import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeEditorOutline} from './native-editor-outline.js';
import {createNativeActorStorage} from './native-actor-storage.js';

// Editor.env WM_MENUSELECT sliders: the dialog's arm 16c5f, the row handler 100159c0, the modeless dialog 0xe0
// (224) with its procedure 10017250 -> 10015730, the trackbar subclass 100156d0 and the EnumWindows callback 100158f0.
// Statics: the menu window found 10024f40, the Editor dialog's thread 10024eb8 and process 10024ed0, the trackbar's
// own procedure 10024ec4.
export const NATIVE_EDITOR_SLIDER_DIALOG=Object.freeze({address:0x10017250});
export const NATIVE_EDITOR_SLIDER_TRACKBAR=0x100156d0;
export const NATIVE_EDITOR_MENU_WINDOW_SEARCH=0x100158f0;
export function createNativeEditorSliders(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor sliders require ${n}.`);};
 const captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a);
 const heap=p=>nativeRuntimeMemoryFor(p)??fail('shared Editor owner'),native=e=>Number.isInteger(e?.nativeCode);
 const get=(p,o)=>{const b=heap(p).bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},set=(p,o,x)=>{const b=heap(p).bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,x|0,true);},ptr=(p,o)=>heap(p).readPointer(p,o),put=(p,o,x)=>heap(p).writePointer(p,o,x);
 const strings=createNativeMenuStrings(world),shell=()=>call('getShlGlobals');
 const staticBytes=(area,rva,n)=>call('getNativeEditorModuleStaticBytes',area.field0.module,rva,n);
 const staticInt=(area,rva)=>{const b=staticBytes(area,rva,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},setStaticInt=(area,rva,x)=>{const b=staticBytes(area,rva,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,x|0,true);};
 const staticPointer=(area,rva)=>heap(staticBytes(area,rva,4)).readPointer(staticBytes(area,rva,4),0),setStaticPointer=(area,rva,x)=>heap(staticBytes(area,rva,4)).writePointer(staticBytes(area,rva,4),0,x);
 const editor=()=>{const area=world.global66a800;if(nil(area))fail('g_PlaysceneEditor (10017250 and 100156d0 dereference its cast)');return area;};
 function automatic(owner,n,body){const h=heap(owner),b=call('getNativeEditorSlidersStackBytes',owner,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 const outlineCall=(p,slot,...a)=>{const actor=p?.execution?p:createNativeActorStorage(heap(p),heap(p).owner(p),'alpo');return createNativeEditorOutline(world).invoke(actor,actor.execution.field0,slot,...a);};
 // The arm 16c5f: each row's value and label list (Editor +fe0 bounciness, +fec rates and speeds, +1014 pauses), from
 // the __RTDynamicCast of Editor +f74; Frame Rate of an interaction without a Sprite_BMP shows nothing.
 function menuSelect(area,hwnd,wParam,hMenu){const id=wParam&65535,target=ptr(area,0xf74);if(nil(target))fail('an Editor +f74 object (16c5f dereferences its cast)');
  const rows={0x4e6c:[target,0x3ccc,0xfe0],0x4eea:[target,0x3cc0,0xfec],0x4eeb:[target,0x3cc4,0x1014],0x4ef0:[target,0x3ce8,0xfec]};
  const field=(p,o)=>heap(p).bytes(p,o,4),list=o=>heap(area).bytes(area,o,12);
  if(id===0x4e8b){const bmp=ptr(target,0x3cc8);if(nil(bmp))return 0;return describe(area,hwnd,wParam,hMenu,field(bmp,0x3c7c),list(0xfec));}
  const [owner,offset,labels]=rows[id];return describe(area,hwnd,wParam,hMenu,field(owner,offset),list(labels));}
 // 100159c0(hwnd, wParam, hMenu, value, labels) in its 0x180 frame (the state MENUITEMINFO +0, the text one +30, the
 // rectangles +160/+170): an enabled row keeps the value (+f7c) and labels (+f80), its text (+f84), destroys an old
 // slider (+f58) and creates dialog 0xe0 beside the open menu window, at the row's height.
 function describe(area,hwnd,wParam,hMenu,value,labels){const id=wParam&65535;return automatic(area,0x180,(h,raw)=>{
  const d=new DataView(h.bytes(raw).buffer,h.bytes(raw).byteOffset,0x180);d.setUint32(0,0x2c,true);d.setUint32(4,1,true);
  call('getMenuItemInfoA',hMenu,id,0,h.bytes(raw,0,0x2c));if(d.getUint32(12,true)&3)return 0; //MIIM_STATE: a grayed or disabled row
  h.bytes(area,0xf5c,1)[0]=0;put(area,0xf7c,value);put(area,0xf80,labels);
  const text=h.registerStackStorage(new Uint8Array(0x100));try{
   h.bytes(raw,0x30,0x2c).fill(0);d.setUint32(0x30,0x2c,true);d.setUint32(0x34,0x10,true);h.writePointer(raw,0x30+36,text);d.setUint32(0x30+40,0x100,true); //MIIM_TYPE
   call('getMenuItemInfoA',hMenu,id,0,h.bytes(raw,0x30,0x2c));strings.assignText(record(area,0xf84),h.bytes(text));}finally{h.releaseStackStorage(text);}
  if(!nil(ptr(area,0xf58))){call('destroyWindow',ptr(area,0xf58));put(area,0xf58,null);}
  put(area,0xf58,call('createDialogParamA',shell().field518,0xe0,hwnd,NATIVE_EDITOR_SLIDER_DIALOG,0));
  let index=(call('getMenuItemCount',hMenu)-1)|0;for(;index>=0;index--)if(call('getMenuItemID',hMenu,index)===id)break;
  const row=(call('getSystemMetrics',15)-2)|0,border=Math.imul(call('getSystemMetrics',6),2);
  setStaticPointer(area,0x24f40,null);const process=staticBytes(area,0x24ed0,4);setStaticInt(area,0x24eb8,call('getWindowThreadProcessId',ptr(area,0xf60),process));
  call('enumWindows',NATIVE_EDITOR_MENU_WINDOW_SEARCH,1);if(nil(staticPointer(area,0x24f40)))call('enumWindows',NATIVE_EDITOR_MENU_WINDOW_SEARCH,0);
  const found=staticPointer(area,0x24f40);if(nil(found))fail('the open menu window (EnumWindows found none: GetWindowRect(NULL) leaves the rectangle uninitialized)');
  call('getWindowRect',found,h.bytes(raw,0x160,16));call('getWindowRect',ptr(area,0xf58),h.bytes(raw,0x170,16));
  const r=o=>d.getInt32(o,true),menuLeft=r(0x160),menuTop=r(0x164),menuRight=r(0x168),dialogLeft=r(0x170),dialogTop=r(0x174),dialogRight=r(0x178),dialogBottom=r(0x17c);
  let x=(menuRight-border)|0,y=((Math.imul(row,index)-Math.trunc(row/2))+menuTop)|0;
  if(((dialogRight-dialogLeft)+x|0)>shell().field290)x=(((menuLeft-dialogRight)+dialogLeft)+border)|0; //flipped to the menu's left
  if(((dialogBottom-dialogTop)+y|0)>shell().field294)y=(y+(shell().field294-dialogBottom)+dialogTop)|0;
  call('setWindowPos',ptr(area,0xf58),0,x,y,0,0,0x255);return 0;});}
 const record=(p,o)=>{const views={};Object.defineProperty(views,'field0',{get:()=>ptr(p,o),set:v=>put(p,o,v)});return views;};
 // 100158f0(hwnd, flag): the first window with no text (on the first pass also without a parent) of the Editor
 // dialog's thread and process stops the enumeration.
 function search(hwnd,flag){const area=editor();
  const title=new Uint8Array(0x100);call('getWindowTextA',hwnd,title,0x100);if(title[0]!==0)return 1;
  if(flag&&!nil(call('getParent',hwnd)))return 1;
  const process=new Uint8Array(4),thread=call('getWindowThreadProcessId',hwnd,process);
  if(thread!==staticInt(area,0x24eb8)||new DataView(process.buffer).getInt32(0,true)!==staticInt(area,0x24ed0))return 1;
  setStaticPointer(area,0x24f40,hwnd);return 0;}
 // The value's label: labels[(count * value) / 101].
 const label=(labels,value)=>{const v=labels,count=get(v,4),index=Math.trunc(Math.imul(count,value)/101);return ptr(ptr(v,0),index*4);};
 // 10017250 -> 10015730(hwnd, message, wParam, lParam).
 function procedure(hwnd,message,wParam,lParam){const area=editor(),value=ptr(area,0xf7c),labels=ptr(area,0xf80);
  switch(message>>>0){
   case 0x110:{const track=call('getDlgItem',hwnd,0x4de);setStaticPointer(area,0x24ec4,call('getWindowLongA',track,-4));call('setWindowLongA',track,-4,NATIVE_EDITOR_SLIDER_TRACKBAR);
    const v=get(value,0);call('sendDlgItemMessageA',hwnd,0x4de,0x406,1,0x640000);call('sendDlgItemMessageA',hwnd,0x4de,0x405,1,v);call('sendDlgItemMessageA',hwnd,0x4de,0x414,0x14,0); //TBM_SETRANGE 0..100, TBM_SETPOS, TBM_SETTICFREQ 20
    call('setDlgItemTextA',hwnd,0x4f2,label(labels,v));const name=record(area,0xf84);strings.appendText(name,staticBytes(area,0x24e74,2)); //mystring += ":"
    call('setDlgItemTextA',hwnd,0x4f1,ptr(area,0xf84));strings.assignText(name,staticBytes(area,0x24f50,1));return 0;}
   case 2:{const target=ptr(area,0xf74);if(nil(target))fail('an Editor +f74 object (10015836 calls its +2f8)');outlineCall(target,0x2f8,1);call('setWindowLongA',call('getDlgItem',hwnd,0x4de),-4,staticPointer(area,0x24ec4));return 0;}
   case 0x114:{const pos=call('sendDlgItemMessageA',hwnd,0x4de,0x400,0,0);call('setDlgItemTextA',hwnd,0x4f2,label(labels,pos));set(value,0,pos);return 0;} //TBM_GETPOS
   case 0x202:call('destroyWindow',hwnd);put(area,0xf58,null);return 0;
  }
  return 0;}
 // 100156d0: a release on the trackbar sets Editor +f5c, then its own procedure runs.
 function trackbar(hwnd,message,wParam,lParam){const area=editor();if((message>>>0)===0x202)heap(area).bytes(area,0xf5c,1)[0]=1;return call('callWindowProcA',staticPointer(area,0x24ec4),hwnd,message,wParam,lParam);}
 return{menuSelect,describe,search,procedure,trackbar};
}
