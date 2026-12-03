import {browserMenuShortcutEvent} from './browser-keybind-settings.js';

// Browser input state in the contained application's screen coordinates.
// Cursor position remains unavailable until the browser supplies a pointer event.
// Pulled pointer (port addition): SetCursorPos and ClipCursor move and confine the Windows cursor (a tug-of-war pulls
// it onto the toy, 45f250), and a page cannot move the real pointer. The game's view of the pointer is the real
// pointer plus a pull, inside the ClipCursor rectangle: SetCursorPos sets the pull so that the view is the given point,
// and the mouse moves the view on from there, as Windows moves a mouse cursor on from where it was put. With no mouse
// button held, each movement of the mouse takes half its length off the pull, so the view rejoins the real pointer as
// the player moves, without a jump. A touch or pen contact is absolute (Windows puts the cursor under it) and ends the
// pull, as losing the page's focus does. cursorPull() is the pull a page draws (native-cursor-frame.js): a mouse's, not
// in the magnified small-screen view; watchPull(fn) hears each change of it. pullDelta() is the view less the pointer.
// A small-screen page may magnify the main window's picture (browser-mobile-layout.js). It then publishes
// data-view-zoom on the container: zoom, picture offset, then the window's left, top, width and height, all in
// container pixels. A pointer inside that window is over the picture point shown there, which is what the
// client's own mapping of the same pointer already reports.
export function browserApplicationPoint(container,e){
 const rect=container.getBoundingClientRect();
 const width=rect.width&&container.clientWidth,height=rect.height&&container.clientHeight;
 const sx=width?width/rect.width:1,sy=height?height/rect.height:1;
 let x=(e.clientX-rect.left)*sx,y=(e.clientY-rect.top)*sy;const view=container.getAttribute?.('data-view-zoom');
 if(view){const [z,ox,oy,l,t,w,h]=view.split(' ').map(Number);if(z>1&&x>=l&&y>=t&&x<=l+w&&y<=t+h){x=l+(x-l-ox)/z;y=t+(y-t-oy)/z;}}
 return{x:Math.trunc(x),y:Math.trunc(y),zoomed:!!view};}
export function createBrowserApplicationInputPlatform({container,managedGameKeys=false,onVisibilityChange}){
 const document=container?.ownerDocument;if(!document?.addEventListener||typeof container.getBoundingClientRect!=='function')throw Error('Application input requires a real game container.');
 const down=new Set(),touchKeys=new Set(),gameKeys=new Set(),pressed=new Set();let cursor=null,disposed=false,applicationPointers=new WeakMap(),pointerEpoch=0,abandonedEpoch=-1;
 let pull={x:0,y:0},clip=null,mouse=true,zoomed=false,drawn=null,watcher=null;
 const key=e=>Number.isInteger(e.keyCode)&&e.keyCode>0&&e.keyCode<256?e.keyCode:({Shift:16,Control:17,Alt:18})[e.key]??0;
 const keydown=e=>{if(managedGameKeys&&browserMenuShortcutEvent(e))return;const id=key(e);if(id&&!(managedGameKeys&&[32,37,38,39,40].includes(id))){if(!down.has(id))pressed.add(id);down.add(id);}},keyup=e=>down.delete(key(e));
 const confine=(x,y)=>clip===null?{x,y}:{x:Math.min(Math.max(x,clip.left),clip.right-1),y:Math.min(Math.max(y,clip.top),clip.bottom-1)};
 const view=()=>cursor===null?null:confine(cursor.x+pull.x,cursor.y+pull.y);
 function report(){const v=view(),next=v!==null&&mouse&&!zoomed&&(v.x!==cursor.x||v.y!==cursor.y)?{x:v.x-cursor.x,y:v.y-cursor.y}:null;if(next?.x===drawn?.x&&next?.y===drawn?.y)return;drawn=next;watcher?.(next===null?null:{...next});}
 let capturedDrag=null;
 const pointer=e=>{if(e.pointerType==='touch'&&capturedDrag?.())return;const p=browserApplicationPoint(container,e);zoomed=p.zoomed;if(typeof e.pointerType==='string')mouse=e.pointerType==='mouse';
  if(cursor!==null&&mouse&&(pull.x||pull.y)&&!down.has(1)&&!down.has(2)&&!down.has(4)){const length=Math.hypot(pull.x,pull.y),k=Math.max(0,length-Math.hypot(p.x-cursor.x,p.y-cursor.y)/2)/length;pull={x:Math.trunc(pull.x*k),y:Math.trunc(pull.y*k)};}
  cursor={x:p.x,y:p.y};report();};
 const contact=e=>{if(e.pointerType==='touch'&&capturedDrag?.())return;mouse=e.pointerType==='mouse';if(!mouse)pull={x:0,y:0};report();};
 const button=(button,active)=>{const id={0:1,1:4,2:2}[button];if(id===undefined)return;if(active){if(!down.has(id))pressed.add(id);down.add(id);}else down.delete(id);};
 const blur=()=>{down.clear();touchKeys.clear();gameKeys.clear();pointerEpoch++;pull={x:0,y:0};report();};
 const visibilityChanged=()=>{const hidden=Boolean(document.hidden);if(hidden)blur();onVisibilityChange?.(hidden);};
 document.addEventListener('visibilitychange',visibilityChanged);
 if(onVisibilityChange)onVisibilityChange(Boolean(document.hidden));
 document.defaultView.addEventListener('pagehide',blur);
 document.addEventListener('keydown',keydown);document.addEventListener('keyup',keyup);document.addEventListener('pointermove',pointer);document.addEventListener('pointerdown',contact,true);document.defaultView.addEventListener('blur',blur);
 const live=()=>{if(disposed)throw Error('Application input platform is disposed.');};
 function getAsyncKeyState(id){live();if(!Number.isInteger(id)||id<0||id>255)throw Error('Application input requires a virtual key byte.');const result=(down.has(id)||touchKeys.has(id)||gameKeys.has(id)?0x8000:0)|(pressed.has(id)?1:0);pressed.delete(id);return(result<<16)>>16;}
 function setGameKey(id,active){live();if(![32,37,38,39,40].includes(id)||typeof active!=='boolean')throw TypeError('Game input requires a camera or arrow key and held state.');if(active){if(!gameKeys.has(id)&&!touchKeys.has(id)&&!down.has(id))pressed.add(id);gameKeys.add(id);}else gameKeys.delete(id);}
 function setTouchArrow(id,active){live();if(id===null){touchKeys.clear();return;}if(![37,38,39,40].includes(id)||typeof active!=='boolean')throw TypeError('Touch input requires an arrow key and held state.');if(active){if(!touchKeys.has(id)&&!down.has(id))pressed.add(id);touchKeys.add(id);}else touchKeys.delete(id);}
 function getCursorPos(output){live();const v=view();if(v===null)return false;if(output instanceof Uint8Array){if(output.length<8)throw Error('Application cursor requires POINT storage.');const d=new DataView(output.buffer,output.byteOffset,8);d.setInt32(0,v.x,true);d.setInt32(4,v.y,true);}else{output.x=v.x;output.y=v.y;}return true;}
 // SetCursorPos and ClipCursor on the game's view, answering TRUE as Windows does; before any pointer is seen there is
 // no position to pull. ClipCursor takes a RECT (16 bytes of native storage, or left/top/right/bottom), or NULL to free
 // the cursor; the original only passes NULL (45f250).
 function setCursorPos(x,y){live();if(!Number.isInteger(x)||!Number.isInteger(y))throw Error('Application cursor requires integer screen coordinates.');if(cursor===null)return false;const v=confine(x,y);pull={x:v.x-cursor.x,y:v.y-cursor.y};report();return true;}
 function clipCursor(rect){live();if(rect===null||rect===0){clip=null;report();return true;}
  const d=rect instanceof Uint8Array&&rect.length>=16?new DataView(rect.buffer,rect.byteOffset,16):null,r=d?{left:d.getInt32(0,true),top:d.getInt32(4,true),right:d.getInt32(8,true),bottom:d.getInt32(12,true)}:rect;
  if(![r?.left,r?.top,r?.right,r?.bottom].every(Number.isInteger)||r.right<=r.left||r.bottom<=r.top)throw Error('Application cursor requires a nonempty RECT.');clip={left:r.left,top:r.top,right:r.right,bottom:r.bottom};report();return true;}
 // Accepted application messages carry client coordinates. Keep each transition until
 // an ordinary native input update samples it; presentation frames never drain this FIFO.
 const emptyPointer=()=>({left:0,right:0,doubleLeft:0,doubleRight:0,point:null});
 // A press the phone page took for its two-finger view (cancelApplicationPointers(true), browser-mobile-layout.js)
 // ends with this sample when the game had already seen the button down: the game lets that press come up without
 // acting on what lies under the finger (native-application-update.js). Other cancellations keep their plain release.
 const abandonedPointer=()=>({...emptyPointer(),abandoned:true});
 const copyPointer=value=>({...value,point:value.point===null?null:{...value.point}});
 function pointerState(app,create){
  let state=applicationPointers.get(app);
  if(state&&state.epoch!==pointerEpoch){state.queue=pointerEpoch===abandonedEpoch&&(state.sample.left||state.sample.right)?[abandonedPointer()]:[];state.sample=emptyPointer();state.epoch=pointerEpoch;}
  if(!state&&create){state={queue:[],sample:emptyPointer(),epoch:pointerEpoch};applicationPointers.set(app,state);}return state;
 }
 function recordApplicationPointer(app,message,lParam){live();
  if(![513,514,515,516,517,518].includes(message))return;
  const state=pointerState(app,true);
  state.queue.push({left:Number(app.flag2c)&255,right:Number(app.flag2d)&255,doubleLeft:Number(message===515),doubleRight:Number(message===518),point:{x:(lParam<<16)>>16,y:lParam>>16}});
 }
 function cancelApplicationPointers(abandoned=false){live();pointerEpoch++;if(abandoned)abandonedEpoch=pointerEpoch;}
 // The game's own cancellations (WM_CANCELMODE and the rest, native-application-messages.js) keep an abandoned release still due.
 function cancelApplicationPointer(app){live();const state=pointerState(app,true);state.queue=state.queue.some(p=>p.abandoned)?[abandonedPointer()]:[];state.sample=emptyPointer();}
 function sampleApplicationPointer(app,advance,active){live();
  if(!active){const state=pointerState(app,true);state.queue=[];state.sample=emptyPointer();return null;}
  const state=pointerState(app,false);if(!state)return null;
  if(advance)state.sample=state.queue.length?state.queue.shift():{left:state.sample.left,right:state.sample.right,doubleLeft:0,doubleRight:0,point:null};
  return copyPointer(state.sample);
 }
 function dispose(){if(disposed)return;disposed=true;document.removeEventListener('visibilitychange',visibilityChanged);document.removeEventListener('keydown',keydown);document.removeEventListener('keyup',keyup);document.removeEventListener('pointermove',pointer);document.removeEventListener('pointerdown',contact,true);document.defaultView.removeEventListener('blur',blur);document.defaultView.removeEventListener('pagehide',blur);down.clear();touchKeys.clear();gameKeys.clear();pressed.clear();applicationPointers=new WeakMap();watcher=null;}
 function watchCapturedDrag(fn){capturedDrag=fn;return()=>{if(capturedDrag===fn)capturedDrag=null;};}
 return{watchCapturedDrag,setGameKey,setTouchArrow,recordApplicationPointer,sampleApplicationPointer,cancelApplicationPointer,cancelApplicationPointers,observePointer:pointer,observeButton:button,buttonDown:id=>{live();return down.has(id);},cursorPosition:view,pullDelta:()=>{const v=view();return v===null?{x:0,y:0}:{x:v.x-cursor.x,y:v.y-cursor.y};},cursorPull:()=>drawn===null?null:{...drawn},watchPull:fn=>{live();watcher=fn;},hostServices:{getAsyncKeyState,getCursorPos,setCursorPos,clipCursor},dispose};
}
