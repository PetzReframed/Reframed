import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationClientInput,BROWSER_PC_KEYS,BROWSER_DROPPED_KEY_CODES} from '../../web/petz/browser-application-client-input.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
// Expected rows: code -> [scan (0x100 = extended), VK, NumLock-off VK]. Scan to
// VK pairs are Windows 11 kbdus.dll's KbdLayerDescriptor tables (base, E0 and
// E1); the extended bit follows the Win32 keystroke-flag rules (Num Lock, Print
// Screen and E0 keys are extended, Pause and Right Shift are not).
const EXPECTED={Escape:[0x01,0x1b],Digit1:[0x02,0x31],Digit2:[0x03,0x32],Digit3:[0x04,0x33],Digit4:[0x05,0x34],Digit5:[0x06,0x35],Digit6:[0x07,0x36],Digit7:[0x08,0x37],Digit8:[0x09,0x38],Digit9:[0x0a,0x39],Digit0:[0x0b,0x30],Minus:[0x0c,0xbd],Equal:[0x0d,0xbb],Backspace:[0x0e,0x08],Tab:[0x0f,0x09],
 KeyQ:[0x10,0x51],KeyW:[0x11,0x57],KeyE:[0x12,0x45],KeyR:[0x13,0x52],KeyT:[0x14,0x54],KeyY:[0x15,0x59],KeyU:[0x16,0x55],KeyI:[0x17,0x49],KeyO:[0x18,0x4f],KeyP:[0x19,0x50],BracketLeft:[0x1a,0xdb],BracketRight:[0x1b,0xdd],Enter:[0x1c,0x0d],ControlLeft:[0x1d,0x11],
 KeyA:[0x1e,0x41],KeyS:[0x1f,0x53],KeyD:[0x20,0x44],KeyF:[0x21,0x46],KeyG:[0x22,0x47],KeyH:[0x23,0x48],KeyJ:[0x24,0x4a],KeyK:[0x25,0x4b],KeyL:[0x26,0x4c],Semicolon:[0x27,0xba],Quote:[0x28,0xde],Backquote:[0x29,0xc0],ShiftLeft:[0x2a,0x10],Backslash:[0x2b,0xdc],
 KeyZ:[0x2c,0x5a],KeyX:[0x2d,0x58],KeyC:[0x2e,0x43],KeyV:[0x2f,0x56],KeyB:[0x30,0x42],KeyN:[0x31,0x4e],KeyM:[0x32,0x4d],Comma:[0x33,0xbc],Period:[0x34,0xbe],Slash:[0x35,0xbf],ShiftRight:[0x36,0x10],NumpadMultiply:[0x37,0x6a],AltLeft:[0x38,0x12],Space:[0x39,0x20],CapsLock:[0x3a,0x14],
 F1:[0x3b,0x70],F2:[0x3c,0x71],F3:[0x3d,0x72],F4:[0x3e,0x73],F5:[0x3f,0x74],F6:[0x40,0x75],F7:[0x41,0x76],F8:[0x42,0x77],F9:[0x43,0x78],F10:[0x44,0x79],NumLock:[0x145,0x90],ScrollLock:[0x46,0x91],
 Numpad7:[0x47,0x67,0x24],Numpad8:[0x48,0x68,0x26],Numpad9:[0x49,0x69,0x21],NumpadSubtract:[0x4a,0x6d],Numpad4:[0x4b,0x64,0x25],Numpad5:[0x4c,0x65,0x0c],Numpad6:[0x4d,0x66,0x27],NumpadAdd:[0x4e,0x6b],Numpad1:[0x4f,0x61,0x23],Numpad2:[0x50,0x62,0x28],Numpad3:[0x51,0x63,0x22],Numpad0:[0x52,0x60,0x2d],NumpadDecimal:[0x53,0x6e,0x2e],
 IntlBackslash:[0x56,0xe2],F11:[0x57,0x7a],F12:[0x58,0x7b],NumpadEqual:[0x59,0x0c],F13:[0x64,0x7c],F14:[0x65,0x7d],F15:[0x66,0x7e],F16:[0x67,0x7f],F17:[0x68,0x80],F18:[0x69,0x81],F19:[0x6a,0x82],F20:[0x6b,0x83],F21:[0x6c,0x84],F22:[0x6d,0x85],F23:[0x6e,0x86],F24:[0x76,0x87],
 KanaMode:[0x70,0],Lang2:[0x71,0xe9],Lang1:[0x72,0],IntlRo:[0x73,0xc1],Lang4:[0x77,0],Lang3:[0x78,0],Convert:[0x79,0],NonConvert:[0x7b,0xeb],IntlYen:[0x7d,0],NumpadComma:[0x7e,0xc2],
 MediaTrackPrevious:[0x110,0xb1],MediaTrackNext:[0x119,0xb0],NumpadEnter:[0x11c,0x0d],ControlRight:[0x11d,0x11],AudioVolumeMute:[0x120,0xad],LaunchApp2:[0x121,0xb7],MediaPlayPause:[0x122,0xb3],MediaStop:[0x124,0xb2],AudioVolumeDown:[0x12e,0xae],AudioVolumeUp:[0x130,0xaf],BrowserHome:[0x132,0xac],
 NumpadDivide:[0x135,0x6f],PrintScreen:[0x137,0x2c],AltRight:[0x138,0x12],Pause:[0x45,0x13],Home:[0x147,0x24],ArrowUp:[0x148,0x26],PageUp:[0x149,0x21],ArrowLeft:[0x14b,0x25],ArrowRight:[0x14d,0x27],End:[0x14f,0x23],ArrowDown:[0x150,0x28],PageDown:[0x151,0x22],Insert:[0x152,0x2d],Delete:[0x153,0x2e],
 MetaLeft:[0x15b,0x5b],MetaRight:[0x15c,0x5c],ContextMenu:[0x15d,0x5d],Sleep:[0x15f,0x5f],BrowserSearch:[0x165,0xaa],BrowserFavorites:[0x166,0xab],BrowserRefresh:[0x167,0xa8],BrowserStop:[0x168,0xa9],BrowserForward:[0x169,0xa7],BrowserBack:[0x16a,0xa6],LaunchApp1:[0x16b,0xb6],LaunchMail:[0x16c,0xb4],MediaSelect:[0x16d,0xb5]};
// Every code value in the UI Events KeyboardEvent code values specification
// (W3C, sections 3.1-3.7 and 3.7.4 Unidentified), plus F13-F24, which the
// specification names by pattern.
const SPEC=['Backquote','Backslash','BracketLeft','BracketRight','Comma',...'0123456789'.split('').map(d=>'Digit'+d),'Equal','IntlBackslash','IntlRo','IntlYen',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c=>'Key'+c),'Minus','Period','Quote','Semicolon','Slash',
 'AltLeft','AltRight','Backspace','CapsLock','ContextMenu','ControlLeft','ControlRight','Enter','MetaLeft','MetaRight','ShiftLeft','ShiftRight','Space','Tab','Convert','KanaMode','Lang1','Lang2','Lang3','Lang4','Lang5','NonConvert',
 'Delete','End','Help','Home','Insert','PageDown','PageUp','ArrowDown','ArrowLeft','ArrowRight','ArrowUp',
 'NumLock',...'0123456789'.split('').map(d=>'Numpad'+d),'NumpadAdd','NumpadBackspace','NumpadClear','NumpadClearEntry','NumpadComma','NumpadDecimal','NumpadDivide','NumpadEnter','NumpadEqual','NumpadHash','NumpadMemoryAdd','NumpadMemoryClear','NumpadMemoryRecall','NumpadMemoryStore','NumpadMemorySubtract','NumpadMultiply','NumpadParenLeft','NumpadParenRight','NumpadStar','NumpadSubtract',
 'Escape',...Array.from({length:24},(_,i)=>'F'+(i+1)),'Fn','FnLock','PrintScreen','ScrollLock','Pause',
 'BrowserBack','BrowserFavorites','BrowserForward','BrowserHome','BrowserRefresh','BrowserSearch','BrowserStop','Eject','LaunchApp1','LaunchApp2','LaunchMail','MediaPlayPause','MediaSelect','MediaStop','MediaTrackNext','MediaTrackPrevious','Power','Sleep','AudioVolumeDown','AudioVolumeMute','AudioVolumeUp','WakeUp',
 'Hyper','Super','Turbo','Abort','Resume','Suspend','Again','Copy','Cut','Find','Open','Paste','Props','Select','Undo','Hiragana','Katakana','Unidentified'];
function setup(){const doc=new EventTarget();doc.defaultView=new EventTarget();const container={ownerDocument:doc,clientWidth:500,clientHeight:300,getBoundingClientRect:()=>({left:0,top:0,width:500,height:300})},input=createBrowserApplicationInputPlatform({container}),jobs=[],received=[],heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0}),schedule:fn=>{jobs.push(fn);return fn;},cancel:()=>{},now:()=>10});
 const client=new EventTarget();Object.assign(client,{clientWidth:200,clientHeight:100,getBoundingClientRect:()=>({left:0,top:0,width:200,height:100}),contains:t=>t===client,focus:()=>{doc.activeElement=client;}});const hwnd=messages.createWindow(m=>received.push(m)),bridge=createBrowserApplicationClientInput({container,inputPlatform:input,messagePlatform:messages,sendMessage:()=>0});bridge.bindWindow(hwnd,{client,classStyle:11});client.focus();
 const key=(type,code,values={})=>{const e=new Event(type,{cancelable:true});Object.assign(e,{code,key:'',keyCode:0,altKey:false,ctrlKey:false,repeat:false,isComposing:false,...values});Object.defineProperty(e,'target',{value:client});doc.dispatchEvent(e);return e;};
 const take=()=>{while(jobs.length)jobs.shift()();return received.splice(0).map(m=>[m.message,m.wParam,m.lParam>>>0]);};
 return{key,take,dispose(){bridge.dispose();input.dispose();messages.dispose();}};}
const lp=(scan,{alt=false,previous=false,up=false}={})=>((1|((scan&255)<<16)|(scan&0x100?1<<24:0)|(alt?1<<29:0)|(previous?1<<30:0)|(up?0x80000000:0))>>>0);
test('the PC key table holds every expected Windows scan code, extended bit and VK',()=>{assert.deepEqual(Object.fromEntries(Object.entries(BROWSER_PC_KEYS).map(([k,v])=>[k,[...v]])),EXPECTED);});
test('every mapped key posts the Windows down/up pair with its scan code, extended bit and VK',()=>{const f=setup();
 for(const [code,[scan,vk,off]]of Object.entries(EXPECTED)){if(code==='PrintScreen'||code.startsWith('Alt')||code==='F10'||!vk)continue;
  const down=f.key('keydown',code,{key:off?'1':''}),up=f.key('keyup',code,{key:off?'1':''});assert.ok(down.defaultPrevented&&up.defaultPrevented,code);
  assert.deepEqual(f.take(),[[0x100,vk,lp(scan)],[0x101,vk,lp(scan,{previous:true,up:true})]],code);
  if(off){f.key('keydown',code,{key:'Home'});f.key('keyup',code,{key:'Home'});assert.deepEqual(f.take(),[[0x100,off,lp(scan)],[0x101,off,lp(scan,{previous:true,up:true})]],code+' NumLock off');}}
 f.dispose();});
test('writing-system keys take the browser layout VK; an unmapped US scan with no layout VK posts nothing',()=>{const f=setup();
 f.key('keydown','KeyQ',{keyCode:65});f.key('keydown','IntlYen',{keyCode:0xdc});f.key('keydown','IntlYen');f.key('keydown','Convert',{keyCode:0x1c});f.key('keydown','Convert');
 assert.deepEqual(f.take(),[[0x100,0x41,lp(0x10)],[0x100,0xdc,lp(0x7d)],[0x100,0x1c,lp(0x79)]]);
 // Fixed keys keep the Windows VK whatever keyCode a non-Windows browser reports.
 f.key('keydown','MetaRight',{keyCode:93});f.key('keydown','AudioVolumeMute',{keyCode:181});assert.deepEqual(f.take(),[[0x100,0x5c,lp(0x15c)],[0x100,0xad,lp(0x120)]]);f.dispose();});
test('Print Screen posts only its release: WM_KEYUP E0 37, or WM_SYSKEYUP SysRq scan 54 with Alt',()=>{const f=setup();
 const down=f.key('keydown','PrintScreen',{keyCode:44});assert.equal(down.defaultPrevented,false);assert.deepEqual(f.take(),[]);
 f.key('keyup','PrintScreen',{keyCode:44});assert.deepEqual(f.take(),[[0x101,0x2c,0xc1370001]]);
 f.key('keydown','AltLeft',{keyCode:18,altKey:true});f.key('keydown','PrintScreen',{altKey:true});f.key('keyup','PrintScreen',{altKey:true});f.key('keyup','AltLeft');
 assert.deepEqual(f.take(),[[0x104,0x12,0x20380001],[0x105,0x2c,0xe0540001],[0x101,0x12,0xc0380001]]);f.dispose();});
test('Pause posts VK_PAUSE scan 45 unextended; with Ctrl it is Break: VK_CANCEL E0 46',()=>{const f=setup();
 f.key('keydown','Pause');f.key('keyup','Pause');f.key('keydown','ControlLeft');f.key('keydown','Pause',{ctrlKey:true});f.key('keyup','Pause',{ctrlKey:true});f.key('keyup','ControlLeft');
 assert.deepEqual(f.take(),[[0x100,0x13,0x00450001],[0x101,0x13,0xc0450001],[0x100,0x11,0x001d0001],[0x100,3,0x01460001],[0x101,3,0xc1460001],[0x101,0x11,0xc01d0001]]);f.dispose();});
test('Alt and F10 follow the Windows system-key message rules',()=>{const f=setup();
 // Alt tapped alone: WM_SYSKEYDOWN with bit 29, WM_SYSKEYUP without it.
 f.key('keydown','AltLeft',{altKey:true});f.key('keydown','AltLeft',{altKey:true,repeat:true});f.key('keyup','AltLeft');
 assert.deepEqual(f.take(),[[0x104,0x12,0x20380001],[0x104,0x12,0x60380001],[0x105,0x12,0xc0380001]]);
 // Alt+X: the letter is a system key; Alt's release is then WM_KEYUP.
 f.key('keydown','AltRight',{altKey:true});f.key('keydown','KeyX',{altKey:true,keyCode:88});f.key('keyup','KeyX',{altKey:true,keyCode:88});f.key('keyup','AltRight');
 assert.deepEqual(f.take(),[[0x104,0x12,0x21380001],[0x104,0x58,0x202d0001],[0x105,0x58,0xe02d0001],[0x101,0x12,0xc1380001]]);
 // Ctrl+Alt+X (and AltGr): WM_KEYDOWN while Ctrl is held, bit 29 still set; an Alt pressed under Ctrl releases as WM_KEYUP.
 f.key('keydown','ControlLeft',{ctrlKey:true});f.key('keydown','AltRight',{ctrlKey:true,altKey:true});f.key('keydown','KeyX',{ctrlKey:true,altKey:true,keyCode:88});f.key('keyup','KeyX',{ctrlKey:true,altKey:true,keyCode:88});f.key('keyup','ControlLeft',{altKey:true});f.key('keyup','AltRight');
 assert.deepEqual(f.take(),[[0x100,0x11,0x001d0001],[0x100,0x12,0x21380001],[0x100,0x58,0x202d0001],[0x101,0x58,0xe02d0001],[0x101,0x11,0xe01d0001],[0x101,0x12,0xc1380001]]);
 // F10 is always a system key, even without Alt and with Ctrl.
 f.key('keydown','F10',{keyCode:121});f.key('keyup','F10');f.key('keydown','F10',{ctrlKey:true});f.key('keyup','F10',{ctrlKey:true});
 assert.deepEqual(f.take(),[[0x104,0x79,0x00440001],[0x105,0x79,0xc0440001],[0x104,0x79,0x00440001],[0x105,0x79,0xc0440001]]);f.dispose();});
test('every UI Events code value either maps or is deliberately dropped, and no key stops input',()=>{
 const mapped=new Set(Object.keys(BROWSER_PC_KEYS)),dropped=new Set(BROWSER_DROPPED_KEY_CODES);
 assert.deepEqual([...mapped].filter(c=>dropped.has(c)),[]);assert.deepEqual(SPEC.filter(c=>!mapped.has(c)&&!dropped.has(c)),[]);assert.deepEqual([...dropped].filter(c=>!SPEC.includes(c)),[]);
 const f=setup();for(const code of [...dropped,'','OSLeft','BrightnessUp','MediaRecord']){for(const type of['keydown','keyup'])assert.equal(f.key(type,code,{keyCode:255,key:'Unidentified'}).defaultPrevented,false,code);}
 assert.deepEqual(f.take(),[]);
 for(const code of SPEC)for(const type of['keydown','keyup'])f.key(type,code,{keyCode:0,key:'Unidentified',altKey:true,ctrlKey:true});f.take();
 f.key('keydown','Space',{keyCode:32});assert.deepEqual(f.take(),[[0x100,0x20,lp(0x39)]]);f.dispose();});
