import {browserMenuShortcutEvent} from './browser-keybind-settings.js';

// Contained HWND input: posted client messages, synchronous capture notices.
// https://learn.microsoft.com/en-us/windows/win32/learnwin32/mouse-clicks
// https://learn.microsoft.com/en-us/windows/win32/inputdev/wm-capturechanged
// https://learn.microsoft.com/en-us/windows/win32/inputdev/wm-keydown
// KeyboardEvent.code maps to the contained PC keyboard's Set-1 scan code;
// browsers do not expose the physical host keyboard's OEM scan code.
// [scan, VK]: scan|0x100 is the lParam extended bit (E0 prefix). VKs are the
// Windows US layout's (kbdus.dll scan tables); a writing-system key takes the
// browser's layout VK (keyCode) and falls back to the US one, or is not
// delivered when the US layout maps its scan code to no key. Numpad digits and
// the decimal key carry their NumLock-off VK third. Ctrl+Pause posts Break
// (VK_CANCEL, E0 46) and Alt+Print Screen the SysRq scan code 54.
export const BROWSER_PC_KEYS={Escape:[1,0x1b],Minus:[12,0xbd],Equal:[13,0xbb],Backspace:[14,8],Tab:[15,9],BracketLeft:[26,0xdb],BracketRight:[27,0xdd],Enter:[28,13],ControlLeft:[29,0x11],Semicolon:[39,0xba],Quote:[40,0xde],Backquote:[41,0xc0],ShiftLeft:[42,0x10],Backslash:[43,0xdc],Comma:[51,0xbc],Period:[52,0xbe],Slash:[53,0xbf],ShiftRight:[54,0x10],NumpadMultiply:[55,0x6a],AltLeft:[56,0x12],Space:[57,0x20],CapsLock:[58,0x14],
 NumLock:[0x145,0x90],ScrollLock:[70,0x91],Pause:[69,0x13],PrintScreen:[0x137,0x2c],Numpad7:[71,0x67,0x24],Numpad8:[72,0x68,0x26],Numpad9:[73,0x69,0x21],NumpadSubtract:[74,0x6d],Numpad4:[75,0x64,0x25],Numpad5:[76,0x65,0x0c],Numpad6:[77,0x66,0x27],NumpadAdd:[78,0x6b],Numpad1:[79,0x61,0x23],Numpad2:[80,0x62,0x28],Numpad3:[81,0x63,0x22],Numpad0:[82,0x60,0x2d],NumpadDecimal:[83,0x6e,0x2e],
 IntlBackslash:[86,0xe2],F11:[87,0x7a],F12:[88,0x7b],NumpadEqual:[0x59,0x0c],F24:[0x76,0x87],KanaMode:[0x70,0],Lang2:[0x71,0xe9],Lang1:[0x72,0],IntlRo:[0x73,0xc1],Lang4:[0x77,0],Lang3:[0x78,0],Convert:[0x79,0],NonConvert:[0x7b,0xeb],IntlYen:[0x7d,0],NumpadComma:[0x7e,0xc2],
 ControlRight:[0x11d,0x11],AltRight:[0x138,0x12],NumpadEnter:[0x11c,13],NumpadDivide:[0x135,0x6f],Home:[0x147,0x24],ArrowUp:[0x148,0x26],PageUp:[0x149,0x21],ArrowLeft:[0x14b,0x25],ArrowRight:[0x14d,0x27],End:[0x14f,0x23],ArrowDown:[0x150,0x28],PageDown:[0x151,0x22],Insert:[0x152,0x2d],Delete:[0x153,0x2e],MetaLeft:[0x15b,0x5b],MetaRight:[0x15c,0x5c],ContextMenu:[0x15d,0x5d],Sleep:[0x15f,0x5f],
 MediaTrackPrevious:[0x110,0xb1],MediaTrackNext:[0x119,0xb0],AudioVolumeMute:[0x120,0xad],LaunchApp2:[0x121,0xb7],MediaPlayPause:[0x122,0xb3],MediaStop:[0x124,0xb2],AudioVolumeDown:[0x12e,0xae],AudioVolumeUp:[0x130,0xaf],BrowserHome:[0x132,0xac],BrowserSearch:[0x165,0xaa],BrowserFavorites:[0x166,0xab],BrowserRefresh:[0x167,0xa8],BrowserStop:[0x168,0xa9],BrowserForward:[0x169,0xa7],BrowserBack:[0x16a,0xa6],LaunchApp1:[0x16b,0xb6],LaunchMail:[0x16c,0xb4],MediaSelect:[0x16d,0xb5]};
for(const [keys,start]of [['1234567890',2],['QWERTYUIOP',16],['ASDFGHJKL',30],['ZXCVBNM',44]])for(let i=0;i<keys.length;i++)BROWSER_PC_KEYS[(/\d/.test(keys[i])?'Digit':'Key')+keys[i]]=[start+i,keys.charCodeAt(i)];
for(let i=1;i<=10;i++)BROWSER_PC_KEYS['F'+i]=[58+i,0x6f+i];
for(let i=13;i<=23;i++)BROWSER_PC_KEYS['F'+i]=[0x57+i,0x6f+i];
Object.freeze(BROWSER_PC_KEYS);
// UI Events code values Windows never posts to a window: keys handled inside
// the keyboard (Fn), by the power manager, or with no PC scan code or VK.
// Any other unlisted code ("Unidentified", vendor keys) is not delivered either.
export const BROWSER_DROPPED_KEY_CODES=Object.freeze(['Fn','FnLock','Help','Eject','Power','WakeUp','Lang5','Hyper','Super','Turbo','Abort','Resume','Suspend','Again','Copy','Cut','Find','Open','Paste','Props','Select','Undo','Hiragana','Katakana','NumpadBackspace','NumpadClear','NumpadClearEntry','NumpadHash','NumpadMemoryAdd','NumpadMemoryClear','NumpadMemoryRecall','NumpadMemoryStore','NumpadMemorySubtract','NumpadParenLeft','NumpadParenRight','NumpadStar','Unidentified']);
const layout=new Set(['Backquote','Backslash','BracketLeft','BracketRight','Comma','Equal','IntlBackslash','IntlRo','IntlYen','Minus','Period','Quote','Semicolon','Slash','KanaMode','Lang1','Lang2','Lang3','Lang4','Convert','NonConvert']);
for(const code of Object.keys(BROWSER_PC_KEYS))if(/^(Key|Digit)/.test(code))layout.add(code);
const TAP_SLOP=10,TAP_REPEAT=24,HOLD=500;
export function createBrowserApplicationClientInput({container,messagePlatform,inputPlatform,sendMessage,longPress=null,keybinds=null}){
 const doc=container?.ownerDocument,fail=n=>{throw Error(`Browser application client input requires ${n}.`);};
 if(!doc?.addEventListener||!messagePlatform?.hostServices?.postMessageA||!inputPlatform?.observePointer||typeof sendMessage!=='function')fail('DOM container, message/input owners and synchronous window procedure');
 const windows=new Map(),keys=new Set(),listeners=[];let capture=null,pointerId=null,pointerButtons=0,disposed=false,active=false,suspended=false,altAlone=false,touch=null,suppressMouse=false,lastTap=null;
 // A mouse press that begins outside the game's windows with no other button down belongs to the page (its menus and
 // panels), as a fresh click in another window does on Windows: it is not given to a window holding the capture, and
 // a native SetCapture while it is down does not take its pointer. After a popup that ate WM_RBUTTONUP the game keeps
 // the capture past a left drag (PetzApp::DoWndProc 403590), and File > Save Petz had then lost its click.
 let pagePress=false;
 const live=()=>{if(disposed)fail('live input owner');};
 const send=(hwnd,message,wParam,lParam)=>{if(suspended){post(hwnd,message,wParam,lParam);return 0;}const r=sendMessage(hwnd,message,wParam,lParam);if(r?.then)fail('synchronous capture notification');return r;};
 const editable=e=>e?.closest?.('input,textarea,select,button,[contenteditable=true]');
 const hit=target=>{for(const [hwnd,w]of windows)if(w.client===target||w.client.contains(target))return hwnd;return null;};
 // While a save waits for storage its boundary keeps the container inert (browser-native-save-boundary.js), and
 // the browser gives a button event over the game to an ancestor of the container. Windows leaves input in the
 // busy thread's queue, so the press belongs to the element under the pointer without that inertness. A worker
 // hears of the event a little later, so the element is looked up when the event is handled.
 // One lookup an event: its listeners here share the answer.
 let looked=null,found=null;
 const pointed=e=>{const t=e.target;if(t===container||!t?.contains?.(container)||typeof doc.elementFromPoint!=='function')return t;if(e===looked)return found;const inert=container.inert===true;if(inert)container.inert=false;try{found=doc.elementFromPoint(e.clientX,e.clientY)??t;looked=e;return found;}finally{if(inert)container.inert=true;}};
 const post=(hwnd,id,wp,lp)=>{if(!messagePlatform.hostServices.postMessageA(hwnd,id,wp,lp))fail('live message HWND');};
 // The same inertness, for the rest of what the container holds and for the keyboard (a pet autosave is such a
 // boundary, every minute by default, and it starts as soon as a dialog's command or a press has ended):
 // - a click on a page control inside the container (a dialog's button or close box, a menu row) is given by the
 //   browser to an ancestor of the container, and the control never hears it. The control under the pointer where the
 //   press began and ended is clicked instead, once, after the boundary (at once when only the press began inside
 //   it). The game's own windows take their presses as messages (mouse below) and are not clicked. A drag from the
 //   page into the container ends on another element than it began on and clicks nothing, as in the browser.
 // - the browser takes the keyboard focus from an inert element (document.activeElement becomes the body). The game
 //   window that had it (held; one pressed during the boundary takes it) keeps the keys, posted as ever, and its held
 //   key bindings; resume() gives it the focus again when the boundary did not.
 let pressed=null,held=null;const waiting=[];
 const covered=()=>suspended&&container.inert===true;
 const unfocused=()=>{const a=doc.activeElement;return a==null||a===doc.body;};
 const heldFocus=()=>held!==null&&windows.has(held)&&covered()&&unfocused()?held:null;
 function deliverClicks(){if(disposed||suspended)return;for(const target of waiting.splice(0))if(target.isConnected!==false)target.click();}
 function bindWindow(hwnd,{client,classStyle,menuButton=null,toggleMenu=null}){live();if(windows.has(hwnd)||!messagePlatform.ownsWindow(hwnd)||!client?.addEventListener||!Number.isInteger(classStyle))fail('distinct live HWND and client');client.tabIndex=0;if(client.dataset)client.dataset.nativeClient='true';const previousTouchAction=client.style?.touchAction;if(client.style)client.style.touchAction='pinch-zoom';const onWheel=e=>wheel(hwnd,e);client.addEventListener('wheel',onWheel,{passive:false});windows.set(hwnd,{client,classStyle,onWheel,previousTouchAction,menuButton,toggleMenu});if(menuButton&&keybinds)markMenuShortcut(windows.get(hwnd));}
 // Port addition: WM_MOUSEWHEEL for the wheel over the client, which the page
 // then does not scroll. wParam: signed delta high word (WHEEL_DELTA 120 a
 // notch, positive away from the user), key state low word; lParam: screen
 // point. Chromium's wheelDeltaY is that delta; otherwise a notch is 100
 // pixels or 3 lines. The worker page cancels it too (browser-remote-objects.js).
 function wheel(hwnd,e){live();e.preventDefault();
  const legacy=e.wheelDeltaY,mode=e.deltaMode,delta=Math.max(-32768,Math.min(32767,Math.round(Number.isFinite(legacy)&&legacy!==0?legacy:-e.deltaY*(mode===1?40:mode===2?120:1.2))));if(delta===0)return;
  inputPlatform.observePointer(e);const p=inputPlatform.cursorPosition();post(hwnd,0x20a,((delta&65535)<<16)|mask(e),((p.y&65535)<<16)|(p.x&65535));
 }
 // A pointer that has already ended (its release reached the page between two of the worker's requests) has no capture
 // to take or give back: the browser answers NotFoundError (Firefox: "Invalid pointer id"), which is not a fault of the game.
 const gone=e=>e?.name==='NotFoundError'||e?.name==='InvalidStateError'||/^(NotFoundError|InvalidStateError)\b/.test(String(e?.message??e));
 const dropPointer=(node,id)=>{try{if(node?.hasPointerCapture?.(id))node.releasePointerCapture(id);}catch(e){if(!gone(e))throw e;}};
 const holdPointer=(node,id)=>{try{node.setPointerCapture(id);}catch(e){if(!gone(e))throw e;}};
 function changeCapture(next){const old=capture;if(old===next)return old;capture=next;
  const previous=windows.get(old)?.client;if(pointerId!==null)dropPointer(previous,pointerId);
  const client=windows.get(next)?.client;if(pointerId!==null&&pointerButtons&&!pagePress&&client)holdPointer(client,pointerId);
  if(old!==null&&windows.has(old))send(old,0x215,0,next);return old;
 }
 function setCapture(hwnd){live();if(!windows.has(hwnd))fail('owned capture HWND');return changeCapture(hwnd);}
 function releaseCapture(){live();changeCapture(null);return true;}
 function unbindWindow(hwnd){live();releaseBindings(hwnd);if(capture===hwnd)changeCapture(null);const w=windows.get(hwnd);if(touch?.hwnd===hwnd)cancelTouch();if(w?.client.dataset)delete w.client.dataset.nativeClient;if(w?.client.style)w.client.style.touchAction=w.previousTouchAction??'';w?.client.removeEventListener('wheel',w.onWheel);return windows.delete(hwnd);}
 const mask=e=>(e.buttons&1?1:0)|(e.buttons&2?2:0)|(e.shiftKey?4:0)|(e.ctrlKey?8:0)|(e.buttons&4?16:0)|(e.buttons&8?32:0)|(e.buttons&16?64:0);
 // Port addition: an alternate press on a page element bound here (the zone over the Case's camera button, which
 // opens the Picture Gallery, browser-camera-options.js) is that element's: the secondary mouse button, or the
 // primary one with Alt. The game hears neither the press nor its release, and a release over the same element runs
 // the element's handler. Alt then no longer counts as held, as after a blur, so its release is not Alt alone. A
 // finger held still on the element for HOLD milliseconds is the same press: the native press it began comes up
 // without acting (an abandoned press, as when the phone page takes one for its two-finger view) and the handler
 // runs. Every other press on the element is the game's, as if the element were not there.
 const alternates=new Map();let alternate=null;
 function alternatePress(element,handler){live();if(!element||typeof handler!=='function'||alternates.has(element))fail('a distinct element and its alternate press handler');if(element.dataset)element.dataset.nativeAlternate='true';alternates.set(element,handler);}
 function alternateMouse(e){
  if(e.type==='mousedown'){alternate=null;if(capture!==null||!(e.button===2||e.button===0&&e.altKey))return false;const target=e.target,handler=alternates.get(target);if(!handler)return false;alternate={button:e.button,target,handler};if(e.altKey){altAlone=false;keys.delete('AltLeft');keys.delete('AltRight');}return true;}
  if(e.type!=='mouseup'||alternate===null||e.button!==alternate.button)return false;
  const a=alternate;alternate=null;if(e.target===a.target)a.handler();return true;
 }
 function mouse(e){live();inputPlatform.observePointer(e);pointerButtons=e.buttons;
  if(touch===null&&alternates.size&&alternateMouse(e))return;
  if(e.type!=='mousemove')inputPlatform.observeButton(e.button,e.type==='mousedown');
  let target=e.target,hwnd=capture??hit(target);if(hwnd===null&&e.type!=='mousemove')hwnd=hit(target=pointed(e));
  if(e.type==='mousedown')pagePress=e.buttons!==0&&(e.buttons&~({0:1,1:4,2:2}[e.button]??0))===0&&(capture===null?hwnd===null:hit(e.target)===null&&hit(pointed(e))===null);
  if(pagePress){if(!e.buttons)pagePress=false;return;}
  if(hwnd===null||editable(target)&&capture===null)return;
  const w=windows.get(hwnd),r=w.client.getBoundingClientRect(),sx=r.width?w.client.clientWidth/r.width:1,sy=r.height?w.client.clientHeight/r.height:1;
  // A client scrolled by the page (the magnified small-screen view, browser-mobile-layout.js) shows its content from that offset.
  // A pulled pointer (browser-application-input-platform.js) is where the game sees it, as Windows reports the cursor.
  const pull=inputPlatform.pullDelta?.()??{x:0,y:0},x=Math.trunc((e.clientX-r.left)*sx+(w.client.scrollLeft||0))+pull.x,y=Math.trunc((e.clientY-r.top)*sy+(w.client.scrollTop||0))+pull.y,lp=((y&65535)<<16)|(x&65535);let id=0x200;
  if(e.type!=='mousemove'){
   const base={0:0x201,1:0x207,2:0x204}[e.button];if(base===undefined)return;
   if(e.type==='mousedown'){w.client.focus({preventScroll:true});if(suspended)held=hwnd;id=base+((w.classStyle&8)&&e.detail>0&&e.detail%2===0?2:0);}else id=base+1;
  }
  post(hwnd,id,mask(e),lp);e.preventDefault();
 }
 // Message choice follows Windows: Alt (without Ctrl) or F10 makes WM_SYSKEY*;
 // Alt released with no other system key since its press is WM_SYSKEYUP,
 // otherwise WM_KEYUP. Bit 29 is set while an Alt key is held. Print Screen's
 // press is taken by the system screen-capture hotkey; only its release posts.
 const heldBindings=new Map();
 function bindingMessage(binding,up,repeat=false){
  const [scan,vk]=BROWSER_PC_KEYS[binding.action.code];inputPlatform.setGameKey(vk,!up);
  post(binding.hwnd,up?0x101:0x100,vk,(1|((scan&255)<<16)|(scan&0x100?1<<24:0)|((up||repeat)?1<<30:0)|(up?0x80000000:0))|0);
 }
 function releaseBindings(hwnd=null){for(const [code,binding]of heldBindings)if(hwnd===null||binding.hwnd===hwnd){heldBindings.delete(code);bindingMessage(binding,true);}}
 function markMenuShortcut(w){
  const code=keybinds.snapshot().menu??'';
  w.client.dataset.menuShortcut=code;w.menuButton.dataset.menuShortcut=code;
 }
 const unsubscribeBindings=keybinds?.subscribe(()=>{releaseBindings();for(const w of windows.values())if(w.menuButton)markMenuShortcut(w);});
 function keyboard(e){live();const hwnd=hit(doc.activeElement)??heldFocus();
  if(keybinds&&e.type==='keyup'&&heldBindings.has(e.code)){const binding=heldBindings.get(e.code);heldBindings.delete(e.code);bindingMessage(binding,true);e.preventDefault();return;}
  if(keybinds&&browserMenuShortcutEvent(e)){
   const w=windows.get(hwnd)??Array.from(windows.values()).find(w=>w.menuButton===doc.activeElement);
   if(w?.toggleMenu){e.preventDefault();if(e.type==='keydown'&&!e.repeat)w.toggleMenu();return;}
  }
  if(hwnd===null||editable(e.target)||e.isComposing)return;
  if(keybinds){
   const action=keybinds.match(e.code);
   if(e.type==='keydown'&&action&&action.id!=='menu'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    // A held key released by a settings change/focus loss needs a fresh press.
    if(e.repeat&&!heldBindings.has(e.code)){e.preventDefault();return;}
    const binding=heldBindings.get(e.code)??{hwnd,action},repeat=heldBindings.has(e.code);heldBindings.set(e.code,binding);bindingMessage(binding,false,repeat);e.preventDefault();return;
   }
   // Remapped or unassigned original controls must not still act as aliases.
   if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();return;}
  }
  const code=e.code,row=Object.hasOwn(BROWSER_PC_KEYS,code)?BROWSER_PC_KEYS[code]:null,up=e.type==='keyup';if(!row||code==='PrintScreen'&&!up)return;
  const alts=()=>keys.has('AltLeft')||keys.has('AltRight'),isAlt=code==='AltLeft'||code==='AltRight',isCtrl=code==='ControlLeft'||code==='ControlRight',altKey=!isAlt&&e.altKey;
  const altBefore=alts()||altKey,ctrlBefore=keys.has('ControlLeft')||keys.has('ControlRight')||!isCtrl&&e.ctrlKey;
  let [scan,vk]=row;
  if(row.length===3)vk=e.key?.length===1?vk:row[2];
  else if(layout.has(code))vk=Number.isInteger(e.keyCode)&&e.keyCode>0&&e.keyCode<256?e.keyCode:vk;
  else if(code==='Pause'&&ctrlBefore)[scan,vk]=[0x146,3];
  else if(code==='PrintScreen'&&altBefore)scan=0x54;
  if(!vk)return;
  const previous=up||e.repeat||keys.has(code);if(up)keys.delete(code);else keys.add(code);
  const altAfter=alts()||altKey;let system;
  if(vk===0x79){system=true;altAlone=false;}
  else if(isAlt){if(up){system=altBefore&&altAlone;altAlone=false;}else if((system=!ctrlBefore))altAlone=true;}
  else if((system=altBefore&&!ctrlBefore))altAlone=false;
  const lp=(1|((scan&255)<<16)|(scan&0x100?1<<24:0)|(altAfter?1<<29:0)|(previous?1<<30:0)|(up?0x80000000:0))|0;
  post(hwnd,(system?0x104:0x100)+(up?1:0),vk,lp);e.preventDefault();
 }
 // An ordered cancellation also clears button messages posted before DOM cancellation. An abandoned one (a press the
 // phone page took for its two-finger view) comes up without acting (browser-application-input-platform.js).
 function cancelPointerInput(abandoned=false){if(!inputPlatform.cancelApplicationPointers)return;inputPlatform.cancelApplicationPointers(abandoned);for(const hwnd of windows.keys())post(hwnd,0x1f,0,0);}
 function cancelMousePointer(){
  if(pointerButtons&1)inputPlatform.observeButton(0,false);
  if(pointerButtons&2)inputPlatform.observeButton(2,false);
  if(pointerButtons&4)inputPlatform.observeButton(1,false);
  pointerButtons=0;alternate=null;cancelPointerInput();changeCapture(null);pointerId=null;
 }
 function activate(next){if(active===next)return;active=next;for(const hwnd of windows.keys())send(hwnd,0x1c,next?1:0,0);}
 function listen(owner,name,fn,capture=false){owner.addEventListener(name,fn,capture);listeners.push([owner,name,fn,capture]);}
 // Touch owns one continuous native mouse gesture. The selected button stays
 // fixed until release; secondary contacts never retarget a held pet or toy.
 // A tap may wander TAP_SLOP and a double tap's second tap may land TAP_REPEAT
 // away, both in CSS pixels: a fingertip is the same size whatever scale the
 // game is shown at (4 native pixels were 1.5 CSS pixels on a phone).
 function touchMouse(e,type,buttons){const t=touch;if(!t)return;
  // The final pointerup sample may be the first one outside the tap radius.
  if(type!=='mousedown')t.moved||=Math.hypot(e.clientX-t.start.clientX,e.clientY-t.start.clientY)>TAP_SLOP;
  t.point={clientX:e.clientX,clientY:e.clientY};mouse({type,target:windows.get(t.hwnd)?.client??e.target,clientX:e.clientX,clientY:e.clientY,buttons,button:t.button,detail:t.detail,shiftKey:false,ctrlKey:false,preventDefault:()=>e.preventDefault()});}
 function cancelTouch(abandoned=false){lastTap=null;if(!touch)return;const t=touch;touch=null;inputPlatform.observeButton(t.button,false);cancelPointerInput(abandoned);pointerButtons=0;const client=windows.get(t.hwnd)?.client;dropPointer(client,t.id);changeCapture(null);pointerId=null;}
 // Port addition: a left touch held still for HOLD milliseconds where longPress(hwnd) answers that the right button
 // acts and the left press started nothing to undo (a pet the right button lifts, browser-touch-long-press.js)
 // becomes the right button there, as a mouse player presses the right button and lets the left one go: the right
 // press first, so the game keeps its capture (403590 releases it on a button-up only while the other button is up),
 // then the left release, both at the finger's place. The touch keeps the right button until it ends.
 function secondary(t){const p=t.point,press=(type,button,buttons)=>mouse({type,target:windows.get(t.hwnd)?.client,clientX:p.clientX,clientY:p.clientY,buttons,button,detail:1,shiftKey:false,ctrlKey:false,preventDefault(){}});
  press('mousedown',2,3);press('mouseup',0,2);t.button=2;}
 // A primary pen delivers compatibility mouse events for its tip and barrel buttons.
 const mouseSource=e=>e.pointerType==='mouse'||(e.pointerType==='pen'&&e.isPrimary);
 // A finger cannot replace the captured native cursor while a mouse or pen button is down.
 const capturedDrag=()=>!touch&&!pagePress&&capture!==null&&pointerId!==null&&pointerButtons!==0;
 const unwatchDrag=inputPlatform.watchCapturedDrag?.(capturedDrag);
 listen(doc,'pointerdown',e=>{
  if(mouseSource(e)){if(!touch){suppressMouse=false;pointerId=e.pointerId;pointerButtons=e.buttons;}return;}
  if(e.pointerType!=='touch'||touch||e.isPrimary===false||editable(e.target))return;
  let hwnd=hit(e.target);if(hwnd===null){const target=pointed(e);if(editable(target))return;hwnd=hit(target);}if(hwnd===null)return;
  if(capturedDrag()){e.preventDefault();return;}
  const button=container.getAttribute?.('data-touch-mode')==='lift'?2:0;
  const double=lastTap&&lastTap.hwnd===hwnd&&lastTap.button===button&&e.timeStamp-lastTap.time>=0&&e.timeStamp-lastTap.time<=500&&Math.hypot(e.clientX-lastTap.clientX,e.clientY-lastTap.clientY)<=TAP_REPEAT;
  touch={id:e.pointerId,hwnd,button,detail:double?2:1,start:{clientX:e.clientX,clientY:e.clientY},started:e.timeStamp,moved:false};lastTap=null;suppressMouse=true;pointerId=e.pointerId;pointerButtons=button===2?2:1;
  holdPointer(windows.get(hwnd).client,e.pointerId);touchMouse(e,'mousedown',pointerButtons);
  const held=alternates.size?alternates.get(e.target):null;if(held){const t=touch;setTimeout(()=>{if(disposed||touch!==t||t.moved)return;cancelTouch(true);held();},HOLD);}
  else if(button===0&&longPress){const t=touch;setTimeout(()=>{if(!disposed&&touch===t&&!t.moved&&longPress(t.hwnd))secondary(t);},HOLD);}
 });
 // A press outside the game's windows ends a double tap, as a click in another window does on Windows: a tap on the
 // game after a tap on a page panel over it (which keeps its pointer events to itself, so this hears it first) is a
 // new single tap, not the second half of a double click.
 listen(doc,'pointerdown',e=>{if(hit(e.target)===null&&hit(pointed(e))===null)lastTap=null;},true);
 listen(doc,'pointermove',e=>{if(!touch){if(mouseSource(e))suppressMouse=false;return;}if(e.pointerId===touch.id)touchMouse(e,'mousemove',touch.button===2?2:1);else if(touch.point)inputPlatform.observePointer(touch.point);});
 listen(doc,'pointerup',e=>{if(touch&&e.pointerId===touch.id){touchMouse(e,'mouseup',0);const t=touch;if(!t.moved&&t.detail===1&&e.timeStamp-t.started>=0&&e.timeStamp-t.started<=500)lastTap={hwnd:t.hwnd,button:t.button,...t.start,time:e.timeStamp};touch=null;pointerButtons=0;const client=windows.get(t.hwnd)?.client;dropPointer(client,t.id);pointerId=null;return;}if(e.pointerId===pointerId)pointerButtons=e.buttons;});
 // The phone page's two-finger view takes the touch with a pointercancel it marks viewGesture (browser-mobile-layout.js).
 listen(doc,'pointercancel',e=>{if(touch&&e.pointerId===touch.id){cancelTouch(e.viewGesture===true);return;}if(e.pointerId===pointerId)cancelMousePointer();});
 listen(doc,'lostpointercapture',e=>{if(touch&&e.pointerId===touch.id){cancelTouch();return;}if(pointerButtons&&e.pointerId===pointerId&&windows.get(capture)?.client===e.target)cancelMousePointer();});
 for(const name of ['mousedown','mouseup','mousemove'])listen(doc,name,e=>{if(suppressMouse||touch){if(hit(e.target)!==null&&!editable(e.target))e.preventDefault();return;}mouse(e);});
 listen(doc,'mousedown',e=>{const t=pointed(e);pressed=t&&t!==container&&container.contains?.(t)&&hit(t)===null?t:null;},true);
 listen(doc,'click',e=>{const t=e.target,target=pressed;pressed=null;if(target===null||t===container||!t?.contains?.(container)||pointed(e)!==target)return;waiting.push(target);deliverClicks();},true);
 for(const name of ['keydown','keyup'])listen(doc,name,keyboard);
 listen(doc,'contextmenu',e=>{if(capture!==null||hit(e.target)!==null)e.preventDefault();});
 listen(doc,'focusin',e=>{if(hit(e.target)===null||editable(e.target))releaseBindings();if(container.contains?.(e.target))activate(true);});
 listen(doc,'focusout',e=>{if((hit(e.relatedTarget)===null||editable(e.relatedTarget))&&!(e.relatedTarget==null&&held!==null&&covered()))releaseBindings();if(e.relatedTarget&&!container.contains?.(e.relatedTarget))activate(false);});
 listen(doc.defaultView,'focus',()=>{if(container.contains?.(doc.activeElement))activate(true);});
 listen(doc.defaultView,'blur',()=>{releaseBindings();cancelTouch();activate(false);cancelPointerInput();keys.clear();altAlone=false;alternate=null;pointerButtons=0;changeCapture(null);pointerId=null;});
 function releasePageInput(){
  releaseBindings();keys.clear();altAlone=false;alternate=null;lastTap=null;
  if(touch)cancelTouch();
  else if(pointerButtons||capture!==null){cancelPointerInput();changeCapture(null);pointerButtons=0;pointerId=null;}
 }
 listen(doc.defaultView,'pagehide',releasePageInput);
 listen(doc,'visibilitychange',()=>{if(doc.hidden)releasePageInput();});
 // The boundary resumes input before its messages and its own state: waiting clicks are given in a task of their own.
 function suspend(){live();if(suspended)fail('exclusive asynchronous input suspension');suspended=true;held=hit(doc.activeElement);let released=false;return()=>{if(released)return;released=true;suspended=false;
  const client=windows.get(held)?.client;held=null;if(client&&!disposed&&unfocused())client.focus({preventScroll:true});if(waiting.length)setTimeout(deliverClicks,0);};}
 function dispose(){if(disposed)return;unwatchDrag?.();unsubscribeBindings?.();for(const binding of heldBindings.values())inputPlatform.setGameKey(binding.action.vk,false);heldBindings.clear();cancelTouch();changeCapture(null);for(const [owner,name,fn,capture]of listeners)owner.removeEventListener(name,fn,capture);for(const w of windows.values()){w.client.removeEventListener('wheel',w.onWheel);if(w.client.dataset)delete w.client.dataset.nativeClient;if(w.client.style)w.client.style.touchAction=w.previousTouchAction??'';}for(const el of alternates.keys())if(el?.dataset)delete el.dataset.nativeAlternate;windows.clear();keys.clear();alternates.clear();disposed=true;}
 return{bindWindow,unbindWindow,alternatePress,suspend,dispose,hostServices:{setCapture,releaseCapture,getCapture:()=>{live();return capture;}},diagnostics:()=>({windows:windows.size,captured:capture!==null,active,disposed})};
}
