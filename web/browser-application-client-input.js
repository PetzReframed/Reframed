// Contained HWND input: posted client messages, synchronous capture notices.
// https://learn.microsoft.com/en-us/windows/win32/learnwin32/mouse-clicks
// https://learn.microsoft.com/en-us/windows/win32/inputdev/wm-capturechanged
// https://learn.microsoft.com/en-us/windows/win32/inputdev/wm-keydown
// KeyboardEvent.code maps to the contained PC keyboard's Set-1 scan code;
// browsers do not expose the physical host keyboard's OEM scan code.
const scans={Escape:1,Minus:12,Equal:13,Backspace:14,Tab:15,BracketLeft:26,BracketRight:27,Enter:28,ControlLeft:29,Semicolon:39,Quote:40,Backquote:41,ShiftLeft:42,Backslash:43,Comma:51,Period:52,Slash:53,ShiftRight:54,NumpadMultiply:55,AltLeft:56,Space:57,CapsLock:58,NumLock:69,ScrollLock:70,Numpad7:71,Numpad8:72,Numpad9:73,NumpadSubtract:74,Numpad4:75,Numpad5:76,Numpad6:77,NumpadAdd:78,Numpad1:79,Numpad2:80,Numpad3:81,Numpad0:82,NumpadDecimal:83,IntlBackslash:86,F11:87,F12:88};
for(const [keys,start]of [['1234567890',2],['QWERTYUIOP',16],['ASDFGHJKL',30],['ZXCVBNM',44]])for(let i=0;i<keys.length;i++)scans[(/\d/.test(keys[i])?'Digit':'Key')+keys[i]]=start+i;
for(let i=1;i<=10;i++)scans['F'+i]=58+i;
const extended={ControlRight:29,AltRight:56,NumpadEnter:28,NumpadDivide:53,Home:71,ArrowUp:72,PageUp:73,ArrowLeft:75,ArrowRight:77,End:79,ArrowDown:80,PageDown:81,Insert:82,Delete:83,MetaLeft:91,MetaRight:92,ContextMenu:93};
export function createBrowserApplicationClientInput({container,messagePlatform,inputPlatform,sendMessage}){
 const doc=container?.ownerDocument,fail=n=>{throw Error(`Browser application client input requires ${n}.`);};
 if(!doc?.addEventListener||!messagePlatform?.hostServices?.postMessageA||!inputPlatform?.observePointer||typeof sendMessage!=='function')fail('DOM container, message/input owners and synchronous window procedure');
 const windows=new Map(),keys=new Set(),listeners=[];let capture=null,pointerId=null,pointerButtons=0,disposed=false,active=false,suspended=false;
 const live=()=>{if(disposed)fail('live input owner');};
 const send=(hwnd,message,wParam,lParam)=>{if(suspended){post(hwnd,message,wParam,lParam);return 0;}const r=sendMessage(hwnd,message,wParam,lParam);if(r?.then)fail('synchronous capture notification');return r;};
 const editable=e=>e?.closest?.('input,textarea,select,button,[contenteditable=true]');
 const hit=target=>{for(const [hwnd,w]of windows)if(w.client===target||w.client.contains(target))return hwnd;return null;};
 const post=(hwnd,id,wp,lp)=>{if(!messagePlatform.hostServices.postMessageA(hwnd,id,wp,lp))fail('live message HWND');};
 function bindWindow(hwnd,{client,classStyle}){live();if(windows.has(hwnd)||!messagePlatform.ownsWindow(hwnd)||!client?.addEventListener||!Number.isInteger(classStyle))fail('distinct live HWND and client');client.tabIndex=0;windows.set(hwnd,{client,classStyle});}
 function changeCapture(next){const old=capture;if(old===next)return old;capture=next;
  const previous=windows.get(old)?.client;if(pointerId!==null&&previous?.hasPointerCapture?.(pointerId))previous.releasePointerCapture(pointerId);
  const client=windows.get(next)?.client;if(pointerId!==null&&pointerButtons&&client)client.setPointerCapture(pointerId);
  if(old!==null&&windows.has(old))send(old,0x215,0,next);return old;
 }
 function setCapture(hwnd){live();if(!windows.has(hwnd))fail('owned capture HWND');return changeCapture(hwnd);}
 function releaseCapture(){live();changeCapture(null);return true;}
 function unbindWindow(hwnd){live();if(capture===hwnd)changeCapture(null);return windows.delete(hwnd);}
 const mask=e=>(e.buttons&1?1:0)|(e.buttons&2?2:0)|(e.shiftKey?4:0)|(e.ctrlKey?8:0)|(e.buttons&4?16:0)|(e.buttons&8?32:0)|(e.buttons&16?64:0);
 function mouse(e){live();inputPlatform.observePointer(e);pointerButtons=e.buttons;
  if(e.type!=='mousemove')inputPlatform.observeButton(e.button,e.type==='mousedown');
  const hwnd=capture??hit(e.target);if(hwnd===null||editable(e.target)&&capture===null)return;
  const w=windows.get(hwnd),r=w.client.getBoundingClientRect(),sx=r.width?w.client.clientWidth/r.width:1,sy=r.height?w.client.clientHeight/r.height:1;
  const x=Math.trunc((e.clientX-r.left)*sx),y=Math.trunc((e.clientY-r.top)*sy),lp=((y&65535)<<16)|(x&65535);let id=0x200;
  if(e.type!=='mousemove'){
   const base={0:0x201,1:0x207,2:0x204}[e.button];if(base===undefined)return;
   if(e.type==='mousedown'){w.client.focus({preventScroll:true});id=base+((w.classStyle&8)&&e.detail>0&&e.detail%2===0?2:0);}else id=base+1;
  }
  post(hwnd,id,mask(e),lp);e.preventDefault();
 }
 function keyboard(e){live();const hwnd=hit(doc.activeElement);if(hwnd===null||editable(e.target)||e.isComposing)return;
  const code=e.code,scan=extended[code]??scans[code];if(scan===undefined)fail(`implemented PC key ${code}`);
  const vk=e.keyCode;if(!Number.isInteger(vk)||vk<1||vk>255)fail('browser virtual key byte');
  const up=e.type==='keyup',previous=up||e.repeat||keys.has(code),alt=e.altKey||code==='AltLeft'||code==='AltRight';
  if(up)keys.delete(code);else keys.add(code);
  const lp=(1|(scan<<16)|(extended[code]!==undefined?1<<24:0)|(alt?1<<29:0)|(previous?1<<30:0)|(up?0x80000000:0))|0;
  post(hwnd,(alt?0x104:0x100)+(up?1:0),vk,lp);e.preventDefault();
 }
 function activate(next){if(active===next)return;active=next;for(const hwnd of windows.keys())send(hwnd,0x1c,next?1:0,0);}
 function listen(owner,name,fn){owner.addEventListener(name,fn);listeners.push([owner,name,fn]);}
 listen(doc,'pointerdown',e=>{if(e.pointerType==='mouse'){pointerId=e.pointerId;pointerButtons=e.buttons;}});
 listen(doc,'pointerup',e=>{if(e.pointerId===pointerId)pointerButtons=e.buttons;});
 listen(doc,'pointercancel',e=>{if(e.pointerId===pointerId){pointerButtons=0;changeCapture(null);pointerId=null;}});
 listen(doc,'lostpointercapture',e=>{if(pointerButtons&&e.pointerId===pointerId&&windows.get(capture)?.client===e.target)changeCapture(null);});
 for(const name of ['mousedown','mouseup','mousemove'])listen(doc,name,mouse);
 for(const name of ['keydown','keyup'])listen(doc,name,keyboard);
 listen(doc,'contextmenu',e=>{if(capture!==null||hit(e.target)!==null)e.preventDefault();});
 listen(doc,'focusin',e=>{if(container.contains?.(e.target))activate(true);});
 listen(doc,'focusout',e=>{if(e.relatedTarget&&!container.contains?.(e.relatedTarget))activate(false);});
 listen(doc.defaultView,'focus',()=>{if(container.contains?.(doc.activeElement))activate(true);});
 listen(doc.defaultView,'blur',()=>{activate(false);keys.clear();pointerButtons=0;changeCapture(null);pointerId=null;});
 function suspend(){live();if(suspended)fail('exclusive asynchronous input suspension');suspended=true;let released=false;return()=>{if(released)return;released=true;suspended=false;};}
 function dispose(){if(disposed)return;changeCapture(null);for(const [owner,name,fn]of listeners)owner.removeEventListener(name,fn);windows.clear();keys.clear();disposed=true;}
 return{bindWindow,unbindWindow,suspend,dispose,hostServices:{setCapture,releaseCapture,getCapture:()=>{live();return capture;}},diagnostics:()=>({windows:windows.size,captured:capture!==null,active,disposed})};
}
