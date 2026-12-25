import {createBrowserI18n} from '../shared/browser-i18n.js';
import {parseNativeDialogTemplate} from './native-dialog-template.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {installClassicDialogStyle,classicDialogFrame,classicLabel} from '../shared/browser-classic-dialog-style.js';
import {classicDialogUnits,classicControlLook,classicControlElement,classicControlParts,classicControlRect,classicStaticLook,classicDialogCaption,classicTemplateReflow} from '../shared/browser-classic-dialog-layout.js';
import {browserCaptionDrag,moveBrowserNativeWindow} from '../shared/browser-caption-drag.js';
import {browserWindowGrip} from '../shared/browser-window-resize.js';
import {BROWSER_GAME_TOP} from '../shared/browser-game-area.js';
import {browserWheelDelta,trackbarWheelLines} from './browser-trackbar-wheel.js';
import {NATIVE_ANSI_CHARACTERS,nativeAnsiByte,nativeAnsiDisplay,nativeAnsiText} from './native-ansi-text.js';
import {createClassicScrollBar} from '../shared/browser-classic-scroll-bar.js';

// Convert displayed CSS pixels back to the original control/client coordinates.
// Captured releases may be outside the control and must retain negative values.
export function browserNativeDialogPoint(node,event,edge=0){
 const box=node.getBoundingClientRect(),sx=box.width&&node.offsetWidth?node.offsetWidth/box.width:1,sy=box.height&&node.offsetHeight?node.offsetHeight/box.height:1;
 const x=Math.trunc((event.clientX-box.left)*sx)-edge,y=Math.trunc((event.clientY-box.top)*sy)-edge;
 return{x,y,lp:((y&0xffff)<<16)|(x&0xffff)};
}

// A trackbar release belongs to its press, even when the browser cancels a
// touch gesture. Teardown removes the document listener before another dialog opens.
export function browserTrackbarPointerRelease(input,doc,release){
 let id=null;const view=doc.defaultView;
 const clear=()=>{id=null;doc.removeEventListener('pointerup',up,true);doc.removeEventListener('pointercancel',cancel,true);view?.removeEventListener('blur',clear);};
 const up=e=>{if(e.pointerId!==id)return;clear();e.nativeTrackbarRelease=true;release(e);};
 const cancel=e=>{if(e.pointerId===id)clear();};
 const down=e=>{if(id!==null||e.button!==0||e.isPrimary===false)return;id=e.pointerId;doc.addEventListener('pointerup',up,true);doc.addEventListener('pointercancel',cancel,true);view?.addEventListener('blur',clear);};
 input.addEventListener('pointerdown',down);
 return()=>{clear();input.removeEventListener('pointerdown',down);};
}
// Subclassed Editor lists have a native right-press action, while ordinary DOM
// lists keep their usual touch selection and scrolling. The popup owns release.
export function browserDialogTouchRight(node,{mode,allowed,press}){
 let suppressed=false;
 const down=e=>{if(e.isPrimary===false)return;if(e.pointerType==='mouse'){suppressed=false;return;}if(e.pointerType!=='touch')return;suppressed=false;if(mode()!=='lift'||!allowed())return;suppressed=true;e.preventDefault();press(e);};
 node.addEventListener('pointerdown',down);
 return{get suppressed(){return suppressed;},dispose(){node.removeEventListener('pointerdown',down);}};
}

// Browser dialog owner: original resources, DOM controls and native procedures.
// Modal EndDialog resolves its continuation; modeless DestroyWindow retires a
// synchronous handle. Modal descendants preserve their parent's disabled state.
// Dialogs join the page after WM_INITDIALOG. Hidden modeless templates stay
// hidden until ShowWindow; paint is queued after the native caller publishes
// the handle. A modeless owner remains interactive outside modal descendants.
// autoAdvance (PETZ_SKIP_PREGAME) presses the dialog's own enabled Next, else
// Finish, one task after initialization; nothing else is answered for it.
// Presentation follows the template as Windows lays it out: dialog units from
// the template font's base units, the non-client frame and caption of its
// styles (a close button only with WS_SYSMENU), DS_CENTER, and classic 3D
// controls (browser-classic-dialog-style.js). No recovered dialog procedure
// answers WM_CTLCOLOR*, so the default COLOR_3DFACE background and window text
// apply. textOverride (port addition) may replace a dialog's static texts.
// extension({module,id,entry,doc,units}) may return a panel below the frame
// or a node marked nativeDialogClient inside the client. Optional finish(result,
// error,{commandId}) runs once at teardown; focusable() joins the dialog keyboard cycle.
// Only panels outside the client receive the additional centering offset.
// closeCommand({module,id,entry}) (port addition) names the WM_COMMAND id the caption's X (an unhandled WM_CLOSE)
// and Escape send; the default is IDCANCEL (2), DefDlgProc's, for every dialog. General Options answers IDOK (1):
// its options apply as they are changed, X and Escape keep them and only its Cancel button puts them back.
// resizable({module,id,entry}) (port addition): true gives a captioned dialog the port windows' size grip
// (browser-window-resize.js); none by default, as in the original. Its controls follow classicTemplateReflow
// (browser-classic-dialog-layout.js) through SetWindowPos, as does the dialog's own window rectangle, so that
// GetWindowRect, GetClientRect and the caption's move keep the new size; the client's paint surface follows the
// client and the dialog is painted again. No WM_SIZE is sent: no recovered procedure handles it. The grip takes a
// press only while the dialog takes input, as its caption does.
// templateOverride({module,id,entry,template}) (port addition) may return a
// changed copy of a parsed template (a deliberate port layout); null keeps it.
// banner({module,id,entry,doc}) (port addition) may return {node,focusable}: a
// box shown inside the window between its caption (and menu) and the client
// area, as wide as the client: the window grows by the box's height; the
// client, its controls and the procedure are unchanged. Tab also reaches the
// focusable elements (before the controls), and Enter on a link is the link's.
// A dialog with a caption moves by it while it takes input (DefDlgProc's
// move loop, browser-caption-drag.js): each step sends WM_MOVING and WM_MOVE to
// the procedure and moves the window rectangle GetWindowRect and ClientToScreen
// read; a dialog without a caption stays where it was placed.
// A BS_OWNERDRAW button (the Postcards choices, dialog 225) is drawn by its
// dialog: each WM_PAINT of a dialog without WS_CLIPCHILDREN (InvalidateRect of
// the dialog then invalidates its children too) is followed by WM_DRAWITEM
// (ODT_BUTTON, ODA_DRAWENTIRE, ODS_DISABLED/ODS_FOCUS) with a DC of the
// button's own canvas; the button draws nothing itself.
// Default Edit window procedure identity returned by GetWindowLongA(GWL_WNDPROC).
const EDIT_DEFAULT=Object.freeze({edit:'default'});
// An anonymous, right-aligned Static immediately to the left of an Edit is its field label.
// Use the displayed node so catalog overrides and later native caption changes are both announced.
let nextFieldLabel=0;
function associateEditLabel(edit,node,previous){
 const label=previous?.item;
 if(label?.className?.ordinal!==130||![65535,0xffffffff].includes(label.id)||
    (label.style&31)!==2||!(label.style&0x10000000)||!label.title||
    label.x+label.width>edit.x||label.y>=edit.y+edit.height||edit.y>=label.y+label.height)return;
 const id='native-field-label-'+(++nextFieldLabel);
 previous.node.setAttribute('id',id);
 node.setAttribute('aria-labelledby',id);
}
// The trackbar (msctls_trackbar32, the Editor's slider dialog 224) is keyed by its class name.
const TRACKBAR='msctls_trackbar32';
const CONTROL_DEFAULTS=new Map([128,129,130,131,132,133,TRACKBAR].map(kind=>[kind,kind===129?EDIT_DEFAULT:Object.freeze({control:'default',kind})]));
const WINDOW_DEFAULT=Object.freeze({window:'default'}); // SetWindowLongA(GWL_WNDPROC,NULL) resets to a callable default.
export function createBrowserIntroDialogPlatform(memory,{container,resourceServices,messagePlatform,surface,windowPlatform,viewport,menuPlatform=null,i18n=createBrowserI18n(),resolveProcedure,resolveWindowElement=()=>null,fallback={},autoAdvance=()=>false,textOverride=()=>null,captionOverride=()=>null,resourceLabel=()=>null,extension=()=>null,templateOverride=()=>null,closeCommand=()=>2,resizable=()=>false,banner=()=>null,listItemAvailability=()=>null,selectListFont=null}={}){
 const dialogs=new Map(),controls=new Map(),paints=new Map(),stack=[],doc=container?.ownerDocument;
 const fail=n=>{throw Error(`Browser Intro dialog requires ${n}.`);},nil=x=>x===null||x===0;
 if(!doc||!resourceServices?.findResource||!messagePlatform?.createWindow||!surface?.bindWindow||!windowPlatform?.bindWindow||typeof resolveProcedure!=='function'||typeof viewport!=='function')fail('resource, DOM, message, surface and window owners');
 const other=(name,args)=>{if(typeof fallback[name]!=='function')fail(`fallback ${name}`);return fallback[name](...args);};
 const ansi=x=>{if(typeof x==='string')return nativeAnsiDisplay(x.split('\0')[0]);const b=nativeRuntimeMemoryFor(x)?.bytes(x)??x;if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI text');return nativeAnsiText(b.subarray(0,b.indexOf(0)));};
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x;
 const output=(raw,values)=>{const b=bytes(raw);if(!(b instanceof Uint8Array)||b.length<values.length*4)fail('native output storage');const d=new DataView(b.buffer,b.byteOffset,b.length);values.forEach((n,i)=>d.setInt32(i*4,n,true));};
 const sync=(fn,...args)=>{const r=fn(...args);if(r?.then)fail('synchronous initialization/paint');return r;};
 const call=(w,message,wp=0,lp=0)=>{
  if(message!==0x111)return sync(w.procedure,w.hwnd,message,wp,lp);
  const previous=w.activeCommand;w.activeCommand=wp&65535;
  try{return sync(w.procedure,w.hwnd,message,wp,lp);}finally{w.activeCommand=previous;}
 };
 const lookup=(hwnd,id)=>dialogs.get(hwnd)?.children.find(c=>c.id===(id>>>0))??null;
 function resource(module,id){const found=resourceServices.findResource(module,id,5);if(nil(found))return null;const loaded=resourceServices.loadResource(module,found);if(nil(loaded))return null;try{return parseNativeDialogTemplate(resourceServices.lockResource(loaded));}finally{resourceServices.freeResource(loaded);}}
 function units(template){return classicDialogUnits(doc,template.font,fail);}
 function changeTitle(w,text){w.caption.textContent=text;w.element.setAttribute('aria-label',text);}
 // Buttons and Statics without SS_NOPREFIX draw "&" as a mnemonic prefix; a
 // check box, radio button or group box keeps its text in its label part.
 function showText(c,text,literal=false){c.label.textContent=literal||!c.prefix?text:classicLabel(text);}
 function paint(w){if(!dialogs.has(w.hwnd)||w.ending||!w.modal&&!windowPlatform.hostServices.isWindowVisible(w.hwnd))return;call(w,15);if(w.drawn===undefined||!(w.template.style&0x02000000)){w.drawn=true;for(const c of w.children)if(c.canvas&&c.item.style&0x10000000&&dialogs.has(w.hwnd)&&!w.ending)drawItem(w,c);}}
 function drawItem(w,c){if(c.ownerList)return drawList(c);const raw=memory.registerStackStorage(new Uint8Array(48)),dc=surface.hostServices.getDC(c.hwnd);try{output(raw,[4,c.id,0,1,(c.enabled?0:4)|(doc.activeElement===c.node?0x10:0),0,0,0,0,c.local.width,c.local.height,0]);memory.writePointer(raw,20,c.hwnd);memory.writePointer(raw,24,dc);call(w,0x2b,c.id,raw);}finally{surface.hostServices.releaseDC(c.hwnd,dc);memory.releaseStackStorage(raw);}}

 // LBS_OWNERDRAWVARIABLE | LBS_HASSTRINGS: strings remain accessible DOM rows,
 // while the parent paints the visible items into one control-owned viewport.
 const listAvailable=row=>row&&!row.nativeAvailability?.hidden&&!row.nativeAvailability?.disabled;
 const listHeight=(c,i)=>c.items[i]?.nativeAvailability?.hidden?0:c.items[i]?.nativeHeight??c.dialog.units.line;
 const listTop=(c,i)=>c.items.slice(0,i).reduce((n,_,k)=>n+listHeight(c,k),0);
 // Native ListBox scrolling is by top item, including variable-height rows
 // (Wine user32/listbox.c: SetTopItem / MakeItemVisible). A viewport-sized
 // canvas supplies trailing space when the final whole-row page is short.
 function scrollList(c,top){if(!c.ownerList){c.node.scrollTop=top;return;}c.canvas.style.top=`${top}px`;c.node.scrollTop=top;}
 function snapList(c){const n=c.items.length;if(!n)return;let last=n-1,used=listHeight(c,last);while(last>0&&used+listHeight(c,last-1)<=c.node.clientHeight)used+=listHeight(c,--last);let index=0;while(index<last&&Math.abs(listTop(c,index+1)-c.node.scrollTop)<=Math.abs(listTop(c,index)-c.node.scrollTop))index++;scrollList(c,listTop(c,index));}
 function measureListRow(c,index){const raw=memory.registerStackStorage(new Uint8Array(24));try{output(raw,[2,c.id,index,0,c.dialog.units.line,0]);call(c.dialog,0x2c,c.id,raw);const b=bytes(raw),d=new DataView(b.buffer,b.byteOffset,24),height=d.getUint32(16,true);if(!height||height>65535)fail('positive bounded owner-draw item height');return height;}finally{memory.releaseStackStorage(raw);}}
 function drawList(c){
  const w=c.dialog;if(!dialogs.has(w.hwnd)||w.ending||!c.node.isConnected)return;
  const width=c.node.clientWidth,height=c.node.clientHeight;if(!width||!height)return;
  if(c.canvas.width!==width)c.canvas.width=width;if(c.canvas.height!==height)c.canvas.height=height;
  const scroll=c.node.scrollTop;c.canvas.style.top=`${scroll}px`;c.canvas.style.width=`${width}px`;c.canvas.style.height=`${height}px`;
  c.canvas.getContext('2d').clearRect(0,0,width,height);
  const raw=memory.registerStackStorage(new Uint8Array(48)),getDC=fallback.getDC??surface.hostServices.getDC,releaseDC=fallback.releaseDC??surface.hostServices.releaseDC;let dc=null,releaseFont=null;
  try{dc=getDC.call(fallback,c.hwnd);if(typeof selectListFont!=='function')fail('owner-draw list control font selector');releaseFont=selectListFont(dc,w.template.font);if(typeof releaseFont!=='function')fail('owner-draw list font lease');let top=0;for(let i=0;i<c.items.length&&dialogs.has(w.hwnd)&&!w.ending;i++){const row=c.items[i],bottom=top+listHeight(c,i);if(!row.nativeAvailability?.hidden&&bottom>scroll&&top<scroll+height){output(raw,[2,c.id,i,1,(row.getAttribute('aria-selected')==='true'?1:0)|(c.enabled?0:4)|(doc.activeElement===c.node&&c.caret===i?0x10:0),0,0,0,top-scroll,width,bottom-scroll,0]);memory.writePointer(raw,20,c.hwnd);memory.writePointer(raw,24,dc);call(w,0x2b,c.id,raw);}top=bottom;}}
  finally{try{releaseFont?.();}finally{try{if(dc!==null)releaseDC.call(fallback,c.hwnd,dc);}finally{memory.releaseStackStorage(raw);}}}
 }
 function repaintList(c){if(!c.ownerList)return;try{drawList(c);}catch(error){if(dialogs.has(c.dialog.hwnd))finish(c.dialog,0,error);else throw error;}}
 function selectList(c,index,notify=false){
  const n=c.items.length,valid=index>=0&&index<n&&listAvailable(c.items[index]);if(c.item.style&0x808)return -1;
  for(let i=0;i<n;i++)c.items[i].setAttribute('aria-selected',String(valid&&i===index));
  if(valid){c.caret=index;const top=listTop(c,index),bottom=top+listHeight(c,index),height=c.node.clientHeight;if(top<c.node.scrollTop)scrollList(c,top);else if(height&&bottom>c.node.scrollTop+height){let first=index,used=listHeight(c,index);while(first>0&&used+listHeight(c,first-1)<=height)used+=listHeight(c,--first);scrollList(c,listTop(c,first));}}
  repaintList(c);if(notify&&valid&&(c.item.style&1))void command(c.dialog,(1<<16)|c.id,c);return valid?index:-1;
 }
 function setupOwnerList(c){
  c.ownerList=true;c.caret=0;c.node.style.padding='0';if(c.node.classList.contains('nd-sunken'))c.node.style.border='2px solid transparent';c.node.tabIndex=c.item.style&0x10000?0:-1;
  const canvas=c.canvas=doc.createElement('canvas');Object.assign(canvas.style,{position:'absolute',left:'0',top:'0',pointerEvents:'none',zIndex:'1'});canvas.setAttribute('aria-hidden','true');c.node.appendChild(canvas);surface.bindWindow(c.hwnd,canvas);
  c.node.addEventListener('scroll',()=>{snapList(c);repaintList(c);});for(const event of ['focus','blur'])c.node.addEventListener(event,()=>repaintList(c));
  c.node.addEventListener('keydown',event=>{if(!c.enabled||!interactive(c.dialog)||c.dialog.busy||![CONTROL_DEFAULTS.get(131),WINDOW_DEFAULT].includes(c.wndproc))return;const n=c.items.length,available=c.items.flatMap((row,i)=>listAvailable(row)?[i]:[]);if(!available.length)return;let i=c.items.findIndex(x=>x.getAttribute('aria-selected')==='true');
   if(event.key==='ArrowDown')i=Math.min(n-1,i+1);else if(event.key==='ArrowUp')i=Math.max(0,i-1);else if(event.key==='Home')i=0;else if(event.key==='End')i=n-1;else if(event.key==='PageDown'||event.key==='PageUp'){const direction=event.key==='PageDown'?1:-1,target=listTop(c,Math.max(i,0))+direction*c.node.clientHeight;i=Math.max(i,0);while(i+direction>=0&&i+direction<n&&(direction>0?listTop(c,i)<target:listTop(c,i)>target))i+=direction;}else return;
   if(!listAvailable(c.items[i])){const backwards=['ArrowUp','Home','PageUp'].includes(event.key),choices=available.filter(k=>backwards?k<=i:k>=i);i=backwards?(choices.at(-1)??available[0]):(choices[0]??available.at(-1));}
   event.preventDefault();selectList(c,i,true);
  });
 }
 function interactive(w){return w.host?interactive(w.host):w.modal?stack.at(-1)===w:stack.length===0;}
 function queuePaint(w){if(w.paintPending)return;w.paintPending=true;doc.defaultView.setTimeout(()=>{w.paintPending=false;if(!dialogs.has(w.hwnd)||w.ending)return;try{paint(w);}catch(error){finish(w,0,error);}},0);}
 function finish(w,result,error){
  if(w.ending)return false;if(w.modal&&stack.at(-1)!==w)fail('top modal completion');if(w.paintDepth&&error){for(const [raw,p]of paints)if(p.w===w){surface.hostServices.releaseDC(w.hwnd,p.dc);paints.delete(raw);w.paintDepth--;}}if(w.paintDepth)fail('paint completion before EndDialog');w.ending=true;
  try{call(w,2);for(const child of [...dialogs.values()].filter(d=>d.host===w))finish(child,0);if(w.modal)call(w,130);}catch(e){error??=e;} //a WS_CHILD dialog (the Open window's hook) is destroyed after its host's WM_DESTROY
  for(const c of w.children){c.disposePointer?.();c.touchRight?.dispose();if(c.canvas)surface.unbindWindow(c.hwnd);windowPlatform.unbindWindow(c.hwnd);messagePlatform.destroyWindow(c.hwnd);controls.delete(c.hwnd);}
  w.children.length=0;if(!w.modal){try{call(w,130);}catch(e){error??=e;}}
  try{w.extension?.finish?.(result,error,{commandId:w.activeCommand??null});}catch(e){error??=e;}
  w.menu?.dispose();if(w.menuHandle)resourceServices.destroyMenu(w.menuHandle);
  surface.unbindWindow(w.hwnd);windowPlatform.unbindWindow(w.hwnd);messagePlatform.destroyWindow(w.hwnd);dialogs.delete(w.hwnd);if(w.modal){stack.pop();w.exitModal?.();}w.overlay.remove();
  if(w.modal&&w.ownerElement){if(w.siblings)for(const {child,inert}of w.siblings)child.inert=inert;else w.ownerElement.inert=w.ownerInert;if(w.ownerAria===null)w.ownerElement.removeAttribute('aria-disabled');else w.ownerElement.setAttribute('aria-disabled',w.ownerAria);}
  if(w.modal){if(w.focusBefore?.isConnected)w.focusBefore.focus();if(error)w.reject(error);else w.resolve(result|0);}else if(error)throw error;return true;
 }
 function advance(w){doc.defaultView.setTimeout(()=>{const c=[10001,10002].map(id=>lookup(w.hwnd,id)).find(c=>c?.enabled);if(c)void command(w,c.id,c);},0);}
 async function command(w,id,control=null){if(w.ending||!interactive(w)||w.busy)return;w.busy=true;const release=w.procedureAsync?messagePlatform.holdModal?.():null; /*an asynchronous command step is one native call: no WM_TIMER until it ends, except in its own modal loops*/const previous=w.activeCommand;w.activeCommand=id&65535;try{const fn=w.procedureAsync??w.procedure;await fn(w.hwnd,0x111,id,control?.hwnd??0);}catch(error){if(dialogs.has(w.hwnd))finish(w,0,error);}finally{w.activeCommand=previous;release?.();w.busy=false;}}
 function dialogBoxParamA(module,id,parent,entry,param){return createDialog(module,id,parent,entry,param,true);}
 function createDialogParamA(module,id,parent,entry,param){if(entry===0x416a60)return other('createDialogParamA',[module,id,parent,entry,param]);return createDialog(module,id,parent,entry,param,false);}
 // options (port): template, a parsed template made here instead of a resource (the Explorer Open window); resolved, its
 // procedure; host, the dialog whose client holds this one as a WS_CHILD dialog (the Open window's hook template):
 // no frame, placed in the host's client below the host's own controls, taking input while its host does.
 function createDialog(module,id,parent,entry,param,modal,options={}){
  const host=options.host??null,original=options.template??resource(module,id);if(!original)return modal?Promise.resolve(-1):null;const template=options.template?original:templateOverride({module,id,entry,template:original})??original;if(template.className!=='')fail('default original dialog class');if(template.menu!==''&&!menuPlatform?.attachMenu)fail('original dialog menu owner');
  const label=(part,controlId,original,item=null)=>{const value=resourceLabel({module,resourceType:5,id,entry,part,controlId,original,controlClass:item?.className?.ordinal,controlStyle:item?.style});if(value!=null&&typeof value!=='string')fail('resource display label');return value??original;},displayTitle=label('title',null,template.title),displayButtons=new Map(template.controls.filter(c=>c.className?.ordinal===128&&[0,1,3,7,9].includes(c.style&15)||c.className?.ordinal===130&&[0,1,2].includes(c.style&31)).map(c=>[c,label(c.className?.ordinal===128&&[0,1].includes(c.style&15)?'control':'authoredControl',c.id,c.title,c)]));
  const resolved=options.resolved??resolveProcedure(entry),procedure=typeof resolved==='function'?resolved:resolved?.procedure,procedureAsync=resolved?.procedureAsync;if(typeof procedure!=='function')fail('native Intro dialog procedure');
  const u=units(template),frame={...classicDialogFrame(host?0x40000000:template.style,host?0:template.exStyle)},overlay=doc.createElement('div'),element=doc.createElement('div'),title=doc.createElement('div'),caption=doc.createElement('span'),close=frame.close?doc.createElement('button'):null,client=doc.createElement('div'),canvas=doc.createElement('canvas'),bounds=viewport(),width=u.x(template.width),height=u.y(template.height);
  if(template.menu!=='')frame.top+=22;Object.assign(overlay.style,{position:'absolute',inset:'0',zIndex:String(modal?100+stack.length:50),background:'transparent',pointerEvents:modal?'auto':'none'});element.style.pointerEvents='auto';installClassicDialogStyle(doc);element.className=`nd-window${frame.border===3?' nd-frame3':frame.border===1?' nd-frame1':''}`;Object.assign(element.style,{font:u.font,lineHeight:`${u.line}px`,letterSpacing:u.spacing});element.setAttribute('role','dialog');element.setAttribute('aria-modal',String(modal));element.dataset.nativeDialogId=String(id);
  const extraTop=banner({module,id,entry,doc}),shownBanner=extraTop?.node??null;if(shownBanner){Object.assign(shownBanner.style,{position:'absolute',left:`${frame.left}px`,top:`${frame.top-frame.edge}px`,width:`${width}px`,boxSizing:'border-box'});element.appendChild(shownBanner);Object.assign(element.style,{position:'absolute',visibility:'hidden'});container.appendChild(element);const grow=shownBanner.offsetHeight;element.remove();element.style.visibility='';frame.top+=grow;} /*port addition: measured once in the page, before the frame is laid out, in layout pixels (a phone's fitted, scaled game would shrink a rendered height)*/
  classicDialogCaption(title,caption,close,frame,close&&i18n.t('dialog.closeWindow'));if(frame.caption)element.appendChild(title);
  if(frame.edge){const edge=doc.createElement('div');edge.className='nd-sunken';Object.assign(edge.style,{position:'absolute',left:`${frame.border}px`,top:`${frame.top-frame.edge}px`,right:`${frame.border}px`,bottom:`${frame.border}px`,pointerEvents:'none'});element.appendChild(edge);} //WS_EX_CLIENTEDGE
  Object.assign(client.style,{position:'absolute',left:`${frame.left}px`,top:`${frame.top}px`,right:`${frame.right}px`,bottom:`${frame.bottom}px`,overflow:'hidden'});canvas.width=width;canvas.height=height;Object.assign(canvas.style,{position:'absolute',left:'0',top:'0',width:`${width}px`,height:`${height}px`,pointerEvents:'none'}); /*the client area follows the window rectangle (MoveWindow); the canvas keeps its pixels*/client.appendChild(canvas);element.appendChild(client);overlay.appendChild(element);const closeId=closeCommand({module,id,entry}),extra=extension({module,id,entry,doc,units:u});if(extra){if(extra.dataset?.nativeDialogClient==='true')client.appendChild(extra);else{element.style.overflow='visible';element.appendChild(extra);}} /*Extensions can share the native client or retain the existing attached-panel layout.*/
  let resolve,reject;const promise=modal?new Promise((yes,no)=>{resolve=yes;reject=no;}):null,ownerElement=dialogs.get(parent)?.element??resolveWindowElement(parent),w={extension:extra,modal,module,id,parent,entry,param,template,units:u,frame,font:Object.freeze({css:u.font}),overlay,element,title,caption,client,canvas,procedure,procedureAsync,host,children:[],resolve,reject,promise,ending:false,busy:false,paintDepth:0,defaultId:0,ownerElement,ownerInert:ownerElement?.inert,ownerAria:ownerElement?.getAttribute('aria-disabled'),focusBefore:doc.activeElement};
  w.hwnd=messagePlatform.createWindow(event=>event.message===0x111&&!modal&&w.procedureAsync?sendFinalMessageA(w.hwnd,0x111,event.wParam,event.lParam):call(w,event.message,event.wParam,event.lParam)); /*a posted WM_COMMAND to a modeless dialog with an asynchronous procedure (the Editor's TrackPopupMenu rows, e.g. Load Bitmap) runs as one of its commands, as sendFinalMessageA does*/dialogs.set(w.hwnd,w);if(modal){stack.push(w);w.exitModal=messagePlatform.enterModal?.()??null;} /*DialogBox's modal loop keeps delivering WM_TIMER to the game (browser-message-platform.js)*/if(modal&&ownerElement){if(ownerElement===container||ownerElement.contains(container)){w.siblings=[...ownerElement.children].filter(child=>child!==container&&!child.contains(container)).map(child=>({child,inert:child.inert}));for(const {child}of w.siblings)child.inert=true;}else ownerElement.inert=true;ownerElement.setAttribute('aria-disabled','true');} /*a dialog hosted inside its owner keeps itself interactive*/changeTitle(w,displayTitle);
  const outerWidth=width+frame.left+frame.right,outerHeight=height+frame.top+frame.bottom,center=Boolean(template.style&0x800),left=host?u.x(template.x):center?bounds.left+Math.trunc((bounds.right-bounds.left-outerWidth)/2):bounds.left+u.x(template.x),top=host?u.y(template.y):center?bounds.top+Math.trunc((bounds.bottom-bounds.top-outerHeight)/2):bounds.top+u.y(template.y); //DS_CENTER: centred in the work area (the game viewport)
  const initial={left,top,right:left+outerWidth,bottom:top+outerHeight};windowPlatform.bindWindow(w.hwnd,{element,rect:initial,viewport,visible:modal||Boolean(template.style&0x10000000),repaint:()=>paint(w),clientInsets:()=>({left:frame.left,top:frame.top,right:frame.right,bottom:frame.bottom}),shownTop:host?undefined:BROWSER_GAME_TOP});surface.bindWindow(w.hwnd,canvas);
  try{
   if(template.menu!==''){w.menuHandle=resourceServices.loadMenuA(module,template.menu.ordinal??template.menu);if(nil(w.menuHandle))fail('loaded dialog menu');const bar=doc.createElement('div');Object.assign(bar.style,{position:'absolute',left:`${frame.left}px`,right:`${frame.right}px`,top:`${frame.top-22}px`,zIndex:'1'});element.appendChild(bar);w.menu=menuPlatform.attachMenu(w.menuHandle,bar,w.hwnd,{nativeMenuLoop:true,editorFileMenu:(template.menu.ordinal??template.menu)===206&&(entry?.address??entry)===0x10017010});}
   if(!modal&&template.style&0x40){call(w,0x30,w.font,0);if(w.ending||!dialogs.has(w.hwnd))return null;}
   for(const item of template.controls){const trackbar=item.className===TRACKBAR,kind=trackbar?TRACKBAR:item.className?.ordinal,group=kind===128&&(item.style&15)===7,multiline=kind===129&&(item.style&4);if(![128,129,130,131,132,133,TRACKBAR].includes(kind)||typeof item.title!=='string')fail('original Button/Edit/Static/ListBox/ScrollBar/ComboBox/trackbar control');const node=classicControlElement(doc,kind,group,multiline),c={hwnd:null,id:item.id,item,node,dialog:w,enabled:!(item.style&0x08000000),edit:kind===129,multiline:Boolean(multiline),wndproc:CONTROL_DEFAULTS.get(kind),userData:0};c.hwnd=messagePlatform.createWindow(event=>controlMessage(c,event.message,event.wParam,event.lParam));controls.set(c.hwnd,c);w.children.push(c);node.dataset.nativeControlId=String(item.id);if(kind===128&&!group)node.type='button';
    const type=item.style&31,look=classicControlLook(kind,item.style,item.exStyle),box=look.box,sunken=look.sunken; //DS_3DLOOK: a WS_BORDER control takes WS_EX_CLIENTEDGE
    c.prefix=kind===128||kind===130&&!(item.style&0x80);c.label=node;if(box||group)c.label=classicControlParts(doc,node,box);
    const ownerDraw=look.ownerDraw;node.className=look.className;if(sunken)node.classList.add('nd-sunken');if(look.scroll)node.classList.add('nd-scroll');
    if(kind===129){node.value=item.title;associateEditLabel(item,node,w.children.at(-2));}else if(!ownerDraw)showText(c,displayButtons.get(item)??item.title);c.text=item.title;if(ownerDraw)Object.assign(node.style,{border:'0',padding:'0',background:'transparent'});node.disabled=!c.enabled;if(!c.enabled&&(kind===130||group))node.classList.add('nd-disabled');const bitmap=kind===130&&type===11;Object.assign(node.style,{position:'absolute',boxSizing:'border-box',overflow:'hidden',display:(item.style&0x10000000)?'':'none'});if(bitmap)node.style.visibility='hidden';
    if(kind===130)classicStaticLook(node,item.style,sunken); //SS_CENTER, SS_RIGHT, SS_SIMPLE, SS_LEFTNOWORDWRAP, SS_*RECT, SS_*FRAME, SS_SUNKEN; a rectangle or frame without SS_NOTIFY answers WM_NCHITTEST with HTTRANSPARENT (dialog 235's frame 0x529 covers its OK)
    client.appendChild(node);const rect={left:initial.left+frame.left+u.x(item.x),top:initial.top+frame.top+u.y(item.y),right:initial.left+frame.left+u.x(item.x+item.width),bottom:initial.top+frame.top+u.y(item.y+item.height)};c.rect=rect;c.local=classicControlRect(u,kind,item,sunken); /*plain lists without LBS_NOINTEGRALHEIGHT show whole rows; OWNERDRAWVARIABLE enforces it (learn.microsoft.com/windows/win32/controls/list-box-styles)*/windowPlatform.bindWindow(c.hwnd,{element:node,rect:{left:c.local.x,top:c.local.y,right:c.local.x+c.local.width,bottom:c.local.y+c.local.height},viewport,repaint:()=>{},visible:Boolean(item.style&0x10000000)});if(ownerDraw){c.canvas=doc.createElement('canvas');c.canvas.width=c.local.width;c.canvas.height=c.local.height;Object.assign(c.canvas.style,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',pointerEvents:'none'});node.appendChild(c.canvas);surface.bindWindow(c.hwnd,c.canvas);}if(group){node.setAttribute('role','group');node.setAttribute('aria-label',c.label.textContent);node.style.pointerEvents='none';} //BS_GROUPBOX: a frame and caption, no BN_CLICKED
   if(trackbar)setupTrackbar(w,c);
   if(kind===132)setupScrollBar(w,c); //the classic control; its position set through SetScrollInfo
   if(kind===133){if((item.style&3)!==3||item.style&0x100)fail('unsorted CBS_DROPDOWNLIST');c.combo=true;node.addEventListener('change',()=>{if(c.enabled)void command(w,(1<<16)|c.id,c);});}
   if(kind===131){if(item.style&2)fail('unsorted original ListBox');c.items=[];if(item.style&0x20){if(!(item.style&0x40)||item.style&0x808)fail('single-selection owner-draw variable ListBox with strings');setupOwnerList(c);}node.setAttribute('role','listbox');if(item.style&0x200000)node.style.overflowY='scroll';if(item.style&0x808){node.setAttribute('aria-multiselectable','true');node.addEventListener('scroll',()=>{const h=u.line,top=Math.round(node.scrollTop/h)*h;if(top!==node.scrollTop)node.scrollTop=top;});} /*a multiple-selection list scrolls by whole rows, as a ListBox does*/
    const own=()=>c.wndproc===CONTROL_DEFAULTS.get(131)||c.wndproc===WINDOW_DEFAULT,at=event=>browserNativeDialogPoint(node,event,sunken?2:0),keys=(event,button)=>button|(event.shiftKey?4:0)|(event.ctrlKey?8:0);
    c.touchRight=browserDialogTouchRight(node,{mode:()=>container.getAttribute('data-touch-mode'),allowed:()=>!own()&&c.enabled&&interactive(w)&&!w.busy,press:event=>{c.double=false;try{subclassed(c,0x204,2,at(event).lp);}catch(error){finish(w,0,error);}}});
    node.addEventListener('contextmenu',event=>event.preventDefault());node.addEventListener('mousedown',event=>{if(c.touchRight.suppressed){event.preventDefault();return;}c.double=false;if(!c.enabled||!interactive(w)||w.busy||(event.button!==0&&event.button!==2))return;const p=at(event),k=keys(event,event.button===0?1:2);c.double=doubleClick(c,event.button,k,event.timeStamp,p.x,p.y)&&event.button===0;if(own())return;event.preventDefault();try{subclassed(c,event.button===2?0x204:c.double?0x203:0x201,k,p.lp);}catch(error){finish(w,0,error);}});
    node.addEventListener('mouseup',event=>{if(c.touchRight.suppressed){event.preventDefault();return;}if(own()||!c.enabled||!interactive(w)||w.busy||event.button!==0)return;try{subclassed(c,0x202,keys(event,0),at(event).lp);}catch(error){finish(w,0,error);}});} //ListBox: LB_ADDSTRING rows; a click selects a row and, with LBS_NOTIFY, sends LBN_SELCHANGE; the second press of a double-click sends LBN_DBLCLK instead (LBS_NOTIFY) and selects nothing; with an installed GWL_WNDPROC (the Editor's sound list, 10017170) a left press is WM_LBUTTONDOWN, or WM_LBUTTONDBLCLK for the second of a double-click, and its release over the list WM_LBUTTONUP (no capture: the subclass keeps the press from the ListBox); a right press is WM_RBUTTONDOWN only (its popup takes the release); all in client coordinates
   if(multiline){node.readOnly=Boolean(item.style&0x800);if(item.style&0x200000)node.style.overflowY='scroll';} //ES_MULTILINE Edit (ES_READONLY, WS_VSCROLL)
   if(kind===128&&!group){const box=(item.style&15)===3,radio=(item.style&15)===9;if(box||radio){c.checked=0;c.radio=radio;node.setAttribute('role',radio?'radio':'checkbox');node.setAttribute('aria-checked','false');} /*BS_AUTOCHECKBOX toggles and BS_AUTORADIOBUTTON checks itself and clears its group before BN_CLICKED*/node.addEventListener('click',()=>{if(!c.enabled)return;if(box)setCheck(c,c.checked?0:1);if(radio)checkRadio(c);void command(w,c.id,c);});if((item.style&15)===1)w.defaultId=item.id;}if(kind===129){c.wndproc=EDIT_DEFAULT;c.userData=0;if(multiline&&item.style&0x1000)node.dataset.nativeWantReturn='true';node.addEventListener('input',()=>{c.text=node.value;changed(c);});node.addEventListener('beforeinput',event=>{if(event.inputType!=='insertText'||(c.wndproc===EDIT_DEFAULT||c.wndproc===WINDOW_DEFAULT)||typeof event.data!=='string')return;event.preventDefault();try{for(const ch of event.data)subclassed(c,0x102,nativeAnsiByte(ch.charCodeAt(0)),0);}catch(error){finish(w,0,error);}});node.addEventListener('compositionend',event=>{if(c.wndproc===EDIT_DEFAULT||c.wndproc===WINDOW_DEFAULT||typeof event.data!=='string'||event.data==='')return;try{composed(c,event.data);}catch(error){finish(w,0,error);}});}}
   close?.addEventListener('click',()=>{if(!interactive(w)||w.busy)return;let handled;try{handled=call(w,16);}catch(error){finish(w,0,error);return;}if(!handled&&dialogs.has(w.hwnd)&&!w.ending){const cancel=lookup(w.hwnd,closeId);if(!cancel||cancel.enabled)void command(w,closeId,cancel);}}); //DefDlgProc: an unhandled WM_CLOSE sends WM_COMMAND IDCANCEL unless Cancel is disabled
   if(frame.caption){let from=null;const live=()=>dialogs.has(w.hwnd)&&!w.ending;browserCaptionDrag(title,{area:()=>container,parts:()=>extra?[element,extra]:[element],buttons:close?[close]:[],allowed:()=>live()&&interactive(w)&&!w.busy,begin:()=>{const raw=memory.registerStackStorage(new Uint8Array(16));try{windowPlatform.hostServices.getWindowRect(w.hwnd,raw);const d=new DataView(raw.buffer,raw.byteOffset,16);from=[0,4,8,12].map(o=>d.getInt32(o,true));}finally{memory.releaseStackStorage(raw);}},move:(dx,dy)=>{if(!live())return;try{moveBrowserNativeWindow(memory,windowPlatform.hostServices,w.hwnd,(m,wp,lp)=>call(w,m,wp,lp),{left:from[0]+dx,top:from[1]+dy,right:from[2]+dx,bottom:from[3]+dy});}catch(error){if(dialogs.has(w.hwnd))finish(w,0,error);}}}); //the caption moves the window (WM_MOVING, WM_MOVE); the port's attached panel moves with it
    if(resizable({module,id,entry})){let reflow=null;browserWindowGrip(element,{area:()=>container,allowed:()=>live()&&interactive(w)&&!w.busy,resize:(cx,cy)=>{if(!live())return;try{
     reflow??=(found=>({bottom:found.bottom.map(c=>[c,Number.parseFloat(c.node.style.left)||0,Number.parseFloat(c.node.style.top)||0]),grow:found.grow.map(c=>[c,c.local.width,c.local.height])}))(classicTemplateReflow(w.children,height)); //from where the controls stand before anything moves (a port layout may have placed one itself: the Welcome page centres its row)
     const added=Math.max(0,cy-outerHeight),cw=cx-frame.left-frame.right,ch=cy-frame.top-frame.bottom;
     windowPlatform.hostServices.setWindowPos(w.hwnd,0,0,0,cx,cy,0x16); //SWP_NOMOVE|SWP_NOZORDER|SWP_NOACTIVATE
     for(const [c,x,y]of reflow.bottom)setWindowPos(c.hwnd,0,x,y+added,0,0,0x15); //SWP_NOSIZE|SWP_NOZORDER|SWP_NOACTIVATE
     for(const [c,cw0,ch0]of reflow.grow)setWindowPos(c.hwnd,0,0,0,cw0,ch0+added,0x16);
     if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;Object.assign(canvas.style,{width:`${cw}px`,height:`${ch}px`});paint(w);} //a new size clears the surface: the dialog paints it again at once
    }catch(error){if(dialogs.has(w.hwnd))finish(w,0,error);}}});}
   }
   if(!host)element.addEventListener('keydown',event=>{if(!interactive(w)||w.busy)return;if(event.key==='Escape'){event.preventDefault();void command(w,closeId);}else if(event.key==='Enter'&&event.target.tagName!=='BUTTON'&&event.target.tagName!=='A'&&event.target.dataset?.nativeWantReturn!=='true'){const c=lookup(w.hwnd,w.defaultId);if(c?.enabled){event.preventDefault();void command(w,c.id,c);}}else if(event.key==='Tab'){const focusable=[...(extraTop?.focusable??[]),...(extra?.focusable?.()??[]),...w.children.filter(c=>c.enabled&&c.item.style&0x10000&&c.item.style&0x10000000).map(c=>c.node)];if(focusable.length){const i=focusable.indexOf(doc.activeElement),next=(i+(event.shiftKey?-1:1)+focusable.length)%focusable.length;focusable[next].focus();event.preventDefault();}}});
   if(modal&&template.style&0x40)call(w,0x30,w.font,0); //DS_SETFONT: WM_SETFONT precedes WM_INITDIALOG
   let focused;w.initializing=true;try{focused=call(w,0x110,0,param);}finally{w.initializing=false;}if(dialogs.has(w.hwnd)){replaceTexts(w);extra?.mount?.({element,activateDefault:()=>{const c=lookup(w.hwnd,w.defaultId);if(c?.enabled)void command(w,c.id,c);},control:id=>lookup(w.hwnd,id)?.node??null,scrollWheel:(id,...targets)=>{const bar=lookup(w.hwnd,id)?.scrollBar;if(bar)for(const t of targets)if(t)bar.bindWheel(t);},change:id=>{const c=lookup(w.hwnd,id);if(c){c.text=editText(c);changed(c);}},interactive:()=>dialogs.has(w.hwnd)&&!w.ending&&interactive(w)&&!w.busy});if(host)host.client.insertBefore(element,host.canvas.nextSibling);else container.appendChild(overlay);if(extra&&extra.dataset?.nativeDialogClient!=='true'){const lift=Math.round(extra.getBoundingClientRect().height/2);if(lift>0)element.style.transform=`translateY(${-lift}px)`;} /*port presentation: the dialog and its attached panel are centred together; the window rectangle native code reads (GetWindowRect, ClientToScreen) stays where DS_CENTER put it*/w.shown=windowPlatform.hostServices.isWindowVisible(w.hwnd);if(w.shown){if(focused)(w.children.find(c=>c.enabled&&c.item.style&0x10000&&c.item.style&0x10000000)?.node??element).focus(); /*WM_INITDIALOG's TRUE: the first visible, enabled WS_TABSTOP control, as the dialog manager chooses it*/else w.pendingFocus?.node.focus();if(modal)paint(w);else queuePaint(w);}if(modal&&autoAdvance())advance(w);}
  }catch(error){if(dialogs.has(w.hwnd))finish(w,0,error);else throw error;}return modal?promise:dialogs.has(w.hwnd)?w.hwnd:null;
 }
 // Port addition: textOverride({module,id,entry}) may return paragraphs for the
 // dialog's visible text Statics, applied after WM_INITDIALOG in reading order
 // (top to bottom, then left to right). A Static without a paragraph is blank;
 // paragraphs beyond the last Static are not shown. Text is shown literally.
 // captionOverride({module,id,entry}) (port addition) may return the caption,
 // set there as SetWindowTextA would.
 function replaceTexts(w){
  const title=captionOverride({module:w.module,id:w.id,entry:w.entry});if(title!=null){if(typeof title!=='string')fail('caption override text');changeTitle(w,title);}
  const rows=textOverride({module:w.module,id:w.id,entry:w.entry});if(rows==null)return;if(!Array.isArray(rows)||rows.some(x=>typeof x!=='string'))fail('text override paragraphs');
  const statics=w.children.filter(c=>c.item.className.ordinal===130&&c.item.style&0x10000000&&[0,1,2,11,12].includes(c.item.style&31)).sort((a,b)=>a.item.y-b.item.y||a.item.x-b.item.x);
  statics.forEach((c,i)=>{c.text=rows[i]??'';showText(c,c.text,true);});
 }
 // Edit subclassing: typed characters reach an installed GWL_WNDPROC as WM_CHAR;
 // the default Edit procedure inserts them. Paste stays the Edit control's own
 // WM_PASTE path, as in Windows, and is not filtered by WM_CHAR procedures.
 // A subclassed edit carries data-native-subclassed, so the worker runtime's page
 // cancels the browser's own insertion even when the worker answers late
 // (browser-remote-objects.js); the procedure then inserts each character once.
 // Double-click (Windows' message queue, as Wine's win32u message.c reimplements it): for a window whose class has
 // CS_DBLCLKS (LISTBOX has it) a second press of the same button on the same window less than GetDoubleClickTime
 // (500 ms) after the first, with the same key state (wParam), and less than SM_CXDOUBLECLK/2 and SM_CYDOUBLECLK/2
 // (4/2) pixels from it, becomes WM_LBUTTONDBLCLK; the press after it starts again. A class without CS_DBLCLKS gets
 // WM_LBUTTONDOWN again; only list boxes take presses here.
 let lastPress=null;
 function doubleClick(c,button,keys,time,x,y){const last=lastPress;lastPress={hwnd:c.hwnd,button,keys,time,x,y};if(!last||last.hwnd!==c.hwnd||last.button!==button||last.keys!==keys||!(time-last.time<500)||Math.abs(x-last.x)>=2||Math.abs(y-last.y)>=2)return false;lastPress=null;return true;}
 function subclassed(c,message,wp,lp){const r=resolveProcedure(c.wndproc),fn=typeof r==='function'?r:r?.procedure;if(typeof fn!=='function')fail('installed Edit procedure');return sync(fn,c.hwnd,message,wp,lp);}
 // User edits send EN_CHANGE (WM_COMMAND, HIWORD 0x300) to the dialog. WM_SETTEXT
 // does not notify here (Windows does for single-line edits only). A multiline
 // Edit keeps CRLF line breaks; ES_WANTRETURN takes Enter as a new line.
 function changed(c){if(c.enabled)void command(c.dialog,(0x300<<16)|c.id,c);}
 function editText(c){return c.multiline?c.node.value.replace(/\r?\n/g,'\r\n'):c.node.value;}
 // Composed text (an IME, a phone keyboard's word in progress) is written by the browser as insertCompositionText,
 // which cannot be cancelled. Windows delivers a finished composition to an Edit as WM_CHAR messages (WM_IME_CHAR
 // through DefWindowProc: https://learn.microsoft.com/en-us/windows/win32/intl/wm-ime-char), so when one ends each
 // of its characters is offered to the installed procedure, and the Edit's own WM_CHAR only notes what reaches it
 // (c.offered). A composition with nothing refused or changed is left exactly as the browser wrote it; otherwise
 // the composed run, found ending at the caret (or nearest before it), is replaced by what the procedure let
 // through, and a caret that was at or after the run's end stays after the same character.
 function composed(c,data){const kept=[];let same=true;c.offered=kept;try{for(const ch of data){const code=nativeAnsiByte(ch.charCodeAt(0)),before=kept.length;subclassed(c,0x102,code,0);if(kept.length===before+1&&kept[before]===code&&NATIVE_ANSI_CHARACTERS[code]===ch)kept[before]=ch;else{same=false;for(let i=before;i<kept.length;i++)kept[i]=NATIVE_ANSI_CHARACTERS[kept[i]&255];}}}finally{c.offered=null;}
  if(same)return;const n=c.node,value=n.value,caret=n.selectionStart??value.length,text=kept.join('');let start=caret-data.length;if(start<0||value.slice(start,caret)!==data)start=value.lastIndexOf(data,Math.max(0,start));if(start<0)return;
  const end=start+data.length,at=caret>=end?caret-data.length+text.length:Math.min(caret,start+text.length);n.setRangeText(text,start,end,'end');n.setSelectionRange(at,at);c.text=n.value;changed(c);}
 function editDefault(c,message,wp,lp){if(message===0x102){if(c.offered){c.offered.push(wp);return 0;}const n=c.node,start=n.selectionStart??n.value.length,end=n.selectionEnd??start;n.setRangeText(NATIVE_ANSI_CHARACTERS[wp&255],start,end,'end');c.text=n.value;changed(c);return 0;}return controlMessage(c,message,wp,lp);}
 function getWindowLongA(hwnd,index){const c=controls.get(hwnd);if(!c)return other('getWindowLongA',[hwnd,index]);if(index===-4)return c.wndproc;if(index===-21)return c.userData;fail('recovered control window long');}
 function setWindowLongA(hwnd,index,value){const c=controls.get(hwnd);if(!c)return other('setWindowLongA',[hwnd,index,value]);if(index===-4){const old=c.wndproc;c.wndproc=nil(value)?WINDOW_DEFAULT:value;if(c.edit){if(c.wndproc===EDIT_DEFAULT||c.wndproc===WINDOW_DEFAULT)delete c.node.dataset.nativeSubclassed;else c.node.dataset.nativeSubclassed='true';}return old;}if(index===-21){const old=c.userData;c.userData=value;return old;}fail('recovered control window long');}
 function callWindowProcA(proc,hwnd,message,wp,lp){const c=controls.get(hwnd);if(c&&(proc===CONTROL_DEFAULTS.get(c.trackbar?TRACKBAR:c.item.className.ordinal)||proc===WINDOW_DEFAULT))return c.edit?editDefault(c,message,wp,lp):controlMessage(c,message,wp,lp);if(!c)return other('callWindowProcA',[proc,hwnd,message,wp,lp]);return subclassed({...c,wndproc:proc},message,wp,lp);}
 // ScrollBar (class 0x84, SB_CTL; SBS_VERT for a vertical one): the classic control of browser-classic-scroll-bar.js, which
 // any dialog's ScrollBar uses. Its arrows, track, thumb (drag or touch), keys and mouse wheel send WM_HSCROLL
 // (WM_VSCROLL) with the scroll code and the control's window to the dialog, which moves it with SetScrollInfo. A
 // WS_TABSTOP one takes the keyboard. Petz 4's General Options wallpaper chooser is the first to use it.
 function setupScrollBar(w,c){
  const vertical=Boolean(c.item.style&1),node=c.node;c.scroll=0;node.setAttribute('role','scrollbar');node.setAttribute('aria-orientation',vertical?'vertical':'horizontal');node.tabIndex=c.item.style&0x10000?0:-1;node.style.touchAction='none';
  const send=(code,pos)=>{if(w.ending||!dialogs.has(w.hwnd))return;try{call(w,vertical?0x115:0x114,((pos&0xffff)<<16)|code,c.hwnd);}catch(error){finish(w,0,error);}};
  c.scrollBar=createClassicScrollBar(doc,node,{vertical,width:c.local.width,height:c.local.height,send,allowed:()=>c.enabled&&interactive(w)&&!w.busy&&!w.ending&&dialogs.has(w.hwnd)});
  if(!c.enabled)c.scrollBar.enable(false);c.disposePointer=()=>c.scrollBar.dispose();
 }
 // Trackbar (TBS_BOTH|TBS_NOTICKS in dialog 224): a range input. TBM_GETPOS 0x400, TBM_SETPOS 0x405, TBM_SETRANGE 0x406
// (MAKELONG(min, max)) and TBM_SETTICFREQ 0x414; dragging sends WM_HSCROLL (TB_THUMBTRACK with the
// position, then TB_ENDTRACK) to the dialog, and the release reaches an installed GWL_WNDPROC as WM_LBUTTONUP.
// https://learn.microsoft.com/en-us/windows/win32/controls/trackbar-control-reference
// Layout of the classic comctl32 trackbar (as Wine's trackbar.c reimplements it; not measured on Windows here), with
// the default thumb length 21 (no TBS_FIXEDLENGTH or TBS_ENABLESELRANGE in the game): the 11-pixel-wide thumb runs
// along the channel from 8 pixels inside each end, 2 pixels from the top (left) edge, or 10 when ticks are drawn there
// (TBS_TOP or TBS_BOTH without TBS_NOTICKS). The range input covers exactly that band.
function setupTrackbar(w,c){const input=doc.createElement('input');input.type='range';c.trackbar={min:0,max:100,pos:0,freq:1,input,tics:null};c.node.textContent='';c.node.appendChild(input);c.node.classList.add('nd-trackbar');input.min='0';input.max='100';input.value='0';input.disabled=!c.enabled;
  // TBS_VERT (the Editor's page 16 period, 0x4f1): minimum at the top, and WM_VSCROLL instead of WM_HSCROLL.
  const vertical=Boolean(c.item.style&2),ticks=!(c.item.style&0x10),across=c.item.style&0xc&&ticks?10:2,along=Math.max((vertical?c.local.height:c.local.width)-16,0);if(vertical){input.style.writingMode='vertical-lr';input.style.direction='ltr';input.classList.add('nd-vert');}
  Object.assign(input.style,{position:'absolute',margin:'0',left:`${vertical?across:8}px`,top:`${vertical?8:across}px`,width:`${vertical?21:along}px`,height:`${vertical?along:21}px`});
  if(ticks){c.trackbar.tics=doc.createElement('div');c.trackbar.tics.className='nd-tics';c.node.appendChild(c.trackbar.tics);drawTics(c);}
  const scroll=code=>{if(w.ending||!dialogs.has(w.hwnd))return;try{call(w,vertical?0x115:0x114,((c.trackbar.pos&0xffff)<<16)|code,c.hwnd);}catch(error){finish(w,0,error);}};
  // The slider dialog's own WM_LBUTTONUP (10015730 destroys itself on it): a release on its client or on a Static
  // without SS_NOTIFY (transparent to the mouse). Other dialogs receive no mouse messages here.
  if(!w.releaseHandled){w.releaseHandled=true;w.client.addEventListener('pointerup',event=>{if(event.nativeTrackbarRelease)return;const t=event.target,s=w.children.find(x=>x.node===t);if(t!==w.client&&t!==w.canvas&&!(s&&s.item.className?.ordinal===130&&!(s.item.style&0x100)))return;if(w.ending||!dialogs.has(w.hwnd))return;
   const {lp}=browserNativeDialogPoint(w.client,event);try{call(w,0x202,0,lp);}catch(error){if(dialogs.has(w.hwnd))finish(w,0,error);}});}
  input.addEventListener('input',()=>{c.trackbar.pos=Number(input.value)|0;scroll(5);});input.addEventListener('change',()=>scroll(8));
  // Port addition (browser-trackbar-wheel.js): the wheel over the trackbar sends it WM_MOUSEWHEEL (wParam: the delta high
  // word, MK_SHIFT/MK_CONTROL low word; lParam: the screen point) through its GWL_WNDPROC; the page does not scroll.
  c.trackbar.scroll=scroll;c.node.addEventListener('wheel',event=>{event.preventDefault();if(!c.enabled||!interactive(w)||w.busy||w.ending||!dialogs.has(w.hwnd))return;const delta=browserWheelDelta(event);if(delta===0)return;
   const r=new Uint8Array(16);getWindowRect(c.hwnd,r);const d=new DataView(r.buffer),point=browserNativeDialogPoint(c.node,event),x=d.getInt32(0,true)+point.x,y=d.getInt32(4,true)+point.y,wp=((delta&0xffff)<<16)|(event.shiftKey?4:0)|(event.ctrlKey?8:0),lp=((y&0xffff)<<16)|(x&0xffff);
   try{if(c.wndproc===CONTROL_DEFAULTS.get(TRACKBAR)||c.wndproc===WINDOW_DEFAULT)trackbarMessage(c,0x20a,wp,lp);else subclassed(c,0x20a,wp,lp);}catch(error){finish(w,0,error);}},{passive:false});
  // A press captures the mouse for the trackbar (as Windows' trackbar does), so its release goes to the trackbar wherever it is.
  c.disposePointer=browserTrackbarPointerRelease(input,doc,event=>{if(c.wndproc===CONTROL_DEFAULTS.get(TRACKBAR)||c.wndproc===WINDOW_DEFAULT||w.ending||!dialogs.has(w.hwnd))return;
   const {lp}=browserNativeDialogPoint(c.node,event);try{subclassed(c,0x202,0,lp);}catch(error){finish(w,0,error);}});}
 // Tick marks (none with TBS_NOTICKS), in COLOR_3DDKSHADOW, 1 pixel wide: 4 pixels long at the first and last positions and,
 // with TBS_AUTOTICKS, 3 pixels long every TBM_SETTICFREQ positions between them (a tick on the last position is not
 // repeated). They start 2 pixels beyond the thumb on its bottom (right) side, its top (left) side for TBS_TOP, or both
 // for TBS_BOTH. Position p lies at 13 + ((length - 27) × (p - min)) / range along the trackbar: under the thumb's
 // centre pixel, 5 pixels into its 11. Same source and limits as the layout above.
 function drawTics(c){const t=c.trackbar,s=c.item.style;if(!t.tics)return;const vertical=Boolean(s&2),length=vertical?c.local.height:c.local.width,range=Math.max(t.max-t.min,1),top=s&0xc?10:2,marks=[[t.min,4],[t.max,4]],layers=[];
  if(s&1&&t.freq>0&&t.max>t.min){let n=Math.trunc((t.max-t.min)/t.freq);if(n&&(t.max-t.min)%t.freq===0)n--;for(let i=1;i<=n;i++)marks.push([t.min+i*t.freq,3]);}
  for(const [p,n]of marks){const at=13+Math.trunc((length-27)*(p-t.min)/range);for(const from of[...(s&0xc?[top-1-n]:[]),...(!(s&4)||s&8?[top+23]:[])])layers.push(vertical?`linear-gradient(currentColor,currentColor) ${from}px ${at}px/${n}px 1px no-repeat`:`linear-gradient(currentColor,currentColor) ${at}px ${from}px/1px ${n}px no-repeat`);}
  t.tics.style.background=layers.join(',');}
 function trackbarMessage(c,message,wp,lp){const t=c.trackbar,clamp=n=>Math.max(t.min,Math.min(t.max,n|0));
  if(message===0x400)return t.pos;
  if(message===0x405){t.pos=clamp(lp);t.input.value=String(t.pos);return 0;}
  if(message===0x406){t.min=(lp<<16)>>16;t.max=lp>>16;t.input.min=String(t.min);t.input.max=String(t.max);t.pos=clamp(t.pos);t.input.value=String(t.pos);drawTics(c);return 0;}
  if(message===0x414){t.freq=wp|0;drawTics(c);return 0;} //TBM_SETTICFREQ matters only with TBS_AUTOTICKS
  if(message===0x202)return 0;
  // WM_MOUSEWHEEL (port addition, browser-trackbar-wheel.js): each whole notch moves one line (the default line size 1;
  // no TBM_SETLINESIZE in the game), clamped to the range; a move notifies like an arrow key, TB_LINEUP 0 or
  // TB_LINEDOWN 1, then TB_ENDTRACK 8.
  if(message===0x20a){const lines=trackbarWheelLines(t,wp>>16),pos=clamp(t.pos+lines);if(pos!==t.pos){t.pos=pos;t.input.value=String(pos);t.scroll(lines<0?0:1);t.scroll(8);}return 0;}
  fail(`recovered trackbar message ${message}`);}
 function controlMessage(c,message,wp,lp){if(c.trackbar)return trackbarMessage(c,message,wp,lp);if(c.combo){if(message===0x143){const row=doc.createElement('option');row.textContent=ansi(lp);const index=c.node.options.length,selected=c.node.selectedIndex;row.value=String(index);c.node.appendChild(row);c.node.selectedIndex=selected;return index;}if(message===0x14e){const index=wp|0;c.node.selectedIndex=index>=0&&index<c.node.options.length?index:-1;return c.node.selectedIndex;}if(message===0x147)return c.node.selectedIndex;const row=c.node.options[wp|0]; /*CB_GETLBTEXTLEN/CB_GETLBTEXT: CB_ERR for a missing row*/if(message===0x149)return row?row.textContent.length:-1;if(message===0x148){if(!row)return -1;const value=row.textContent,b=bytes(lp);if(!(b instanceof Uint8Array)||b.length<value.length+1)fail('text output capacity');for(let i=0;i<value.length;i++)b[i]=nativeAnsiByte(value.charCodeAt(i));b[value.length]=0;return value.length;}}if(message===0xe)return(c.edit?editText(c):c.text).length; /*WM_GETTEXTLENGTH excludes the terminator*/if(message===0x180&&c.items){const row=doc.createElement('div'),index=c.items.length;row.textContent=ansi(lp);row.setAttribute('role','option');row.setAttribute('aria-selected','false');row.nativeHeight=c.ownerList?measureListRow(c,index):c.dialog.units.line;row.style.height=`${row.nativeHeight}px`;if(c.ownerList){row.setAttribute('aria-label',row.textContent);Object.assign(row.style,{color:'transparent',background:'transparent',padding:'0'});const policy=listItemAvailability({module:c.dialog.module,dialogId:c.dialog.id,param:c.dialog.param,controlId:c.id,index,text:row.textContent});if(policy?.then)fail('synchronous list item availability');row.nativeAvailability={hidden:Boolean(policy?.hidden),disabled:Boolean(policy?.disabled)};if(typeof policy?.key==='string')row.dataset.uiControl=policy.key;if(row.nativeAvailability.hidden){row.style.display='none';row.setAttribute('aria-hidden','true');}if(row.nativeAvailability.disabled){row.setAttribute('aria-disabled','true');Object.assign(row.style,{position:'relative',zIndex:'2',background:'rgba(255,255,255,0.55)'});}}row.addEventListener('click',event=>{if(!c.enabled||!listAvailable(row)||c.wndproc!==CONTROL_DEFAULTS.get(131)&&c.wndproc!==WINDOW_DEFAULT)return;if(c.double){if(c.item.style&1)void command(c.dialog,(2<<16)|c.id,c);return;} /*WM_LBUTTONDBLCLK: LBN_DBLCLK, the selection stays*/if(c.item.style&0x800){const at=c.items.indexOf(row);if(event.ctrlKey)row.setAttribute('aria-selected',String(row.getAttribute('aria-selected')!=='true'));else if(event.shiftKey&&c.anchor!==undefined){const [lo,hi]=[Math.min(c.anchor,at),Math.max(c.anchor,at)];c.items.forEach((x,i)=>x.setAttribute('aria-selected',String(i>=lo&&i<=hi)));}else for(const x of c.items)x.setAttribute('aria-selected',String(x===row));if(!event.shiftKey)c.anchor=at;} /*LBS_EXTENDEDSEL: Ctrl toggles the row, Shift selects from the anchor row, a plain click selects the row only*/else for(const x of c.items)x.setAttribute('aria-selected',String(x===row));if(c.ownerList){c.caret=c.items.indexOf(row);c.node.focus();repaintList(c);}if(c.item.style&1)void command(c.dialog,(1<<16)|c.id,c);});c.items.push(row);c.node.appendChild(row);if(c.ownerList)queuePaint(c.dialog);return index;} /*LB_ADDSTRING*/
  if(c.items&&message>=0x184&&message<=0x1a2){const list=c.items,n=list.length,on=x=>x.getAttribute('aria-selected')==='true',multiple=Boolean(c.item.style&0x808),h=c.dialog.units.line;
   if(message===0x184){for(const x of list)x.remove();list.length=0;c.anchor=undefined;c.caret=0;c.node.scrollTop=0;repaintList(c);return 0;} //LB_RESETCONTENT
   if(message===0x188)return multiple?(c.caret??c.anchor??0):list.findIndex(on); //LB_GETCURSEL
   if(message===0x186)return selectList(c,wp|0); //LB_SETCURSEL, no notification
   if(message===0x18b)return n; //LB_GETCOUNT
   if(message===0x18e){if(c.ownerList){let i=0;while(i+1<n&&listTop(c,i+1)<=c.node.scrollTop)i++;return i;}return Math.min(Math.round(c.node.scrollTop/h),Math.max(n-1,0));} //LB_GETTOPINDEX
   if(message===0x1a1)return c.ownerList?((wp|0)>=0&&(wp|0)<n?listHeight(c,wp|0):-1):h; //LB_GETITEMHEIGHT: the font's height
   if(message===0x187){const i=wp|0;return i>=0&&i<n?Number(on(list[i])):-1;} //LB_GETSEL
   if(message===0x185){if(!multiple)return -1;const i=lp|0;if(i!==-1&&(i<0||i>=n))return -1;for(const [k,x]of list.entries())if(i===-1||k===i)x.setAttribute('aria-selected',String(Boolean(wp)));return 0;} //LB_SETSEL: wParam selects, lParam -1 is every row
   if(message===0x190)return multiple?list.filter(on).length:-1; //LB_GETSELCOUNT
   if(message===0x191){if(!multiple)return -1;const rows=[...list.keys()].filter(i=>on(list[i])).slice(0,Math.max(wp|0,0));output(lp,rows);return rows.length;} //LB_GETSELITEMS
   if(message===0x189){const i=wp|0;if(i<0||i>=n)return -1;const value=list[i].textContent,b=bytes(lp);if(!(b instanceof Uint8Array)||b.length<value.length+1)fail('text output capacity');for(let k=0;k<value.length;k++)b[k]=nativeAnsiByte(value.charCodeAt(k));b[value.length]=0;return value.length;} //LB_GETTEXT
   if(message===0x1a2){const wanted=ansi(lp).toLowerCase(),start=(wp|0)>=0&&(wp|0)<n?wp|0:-1;for(let k=1;k<=n;k++){const i=(start+k)%n;if(list[i].textContent.toLowerCase()===wanted)return i;}return -1;} //LB_FINDSTRINGEXACT: case-insensitive, after wParam, wrapping
  }
  if(c.items&&(message===0x201||message===0x202||message===0x204))return 0; /*the default ListBox procedure under a subclass that passes the press on: the 10017170 list passes only WM_RBUTTONDOWN, which a ListBox ignores, and WM_LBUTTONUP, which it ignores without its own press*/
  if(c.items&&message===0x203){if(c.item.style&1&&c.items.length&&dialogs.has(c.dialog.hwnd)&&!c.dialog.ending){if(c.dialog.procedureAsync)void command(c.dialog,(2<<16)|c.id,c);else call(c.dialog,0x111,(2<<16)|c.id,c.hwnd);}return 0;} /*WM_LBUTTONDBLCLK: SendMessage(parent, WM_COMMAND, LBN_DBLCLK) with LBS_NOTIFY; no selection changes (as Wine's user32 listbox.c does). A dialog with an asynchronous procedure takes it as one of its commands, so a MessageBox inside it (the Editor's sound list: Could not play sound) can wait*/if(message===0xb1&&c.edit){const n=c.node.value.length,start=wp<0?n:Math.min(wp,n),end=lp<0?n:Math.min(lp,n);c.node.setSelectionRange(Math.min(start,end),Math.max(start,end));return 1;}if(message===0xf2&&c.item.className.ordinal===128)return (c.checked??0)|(doc.activeElement===c.node?8:0) /*BM_GETSTATE: BST_CHECKED, BST_FOCUS*/;if(message===0xf4){if(c.item.className.ordinal!==128)fail('BM_SETSTYLE Button');if((wp&15)===1)c.dialog.defaultId=c.id;c.node.classList.toggle('nd-default',(wp&15)===1);return 0;}if(message===0xc){c.text=ansi(lp);if(c.edit)c.node.value=c.text;else{const w=c.dialog,value=w.initializing?resourceLabel({module:w.module,resourceType:5,id:w.id,entry:w.entry,part:'initializedControl',controlId:c.id,controlClass:c.item.className?.ordinal,controlStyle:c.item.style,original:c.item.title,nativeText:c.text}):null;if(value!=null&&typeof value!=='string')fail('resource display label');showText(c,value??c.text);if(c.node.getAttribute('role')==='group')c.node.setAttribute('aria-label',c.label.textContent);}return 1;}return other('sendMessageA',[c.hwnd,message,wp,lp]);}
 // WinMenu::EndMenu 407ee0 sends its row's WM_COMMAND as its last action, so a
 // dialog with an asynchronous procedure takes it as one of its own commands:
 // modal steps suspend the procedure and the dialog stays busy until it returns.
 // Any other message is SendMessageA. The menu ignores the result.
 function sendFinalMessageA(hwnd,message,wp,lp){const w=dialogs.get(hwnd);if(!w||message!==0x111||!w.procedureAsync)return sendMessageA(hwnd,message,wp,lp);if(w.ending)fail('an idle dialog for a menu command');
  // A modal dialog it owns (DialogBox inside one of its commands, the Editor's Add / Remove Sounds) dispatches the posted
  // WM_COMMAND of a TrackPopupMenu owned by it (the sound list's popup, 10015390) to its procedure again, re-entering it.
  if(w.busy){if(!stack.some(m=>m.parent===w.hwnd))fail('an idle dialog for a menu command');const release=messagePlatform.holdModal?.()??null;void (async()=>{try{await w.procedureAsync(w.hwnd,0x111,wp,lp);}catch(error){if(dialogs.has(w.hwnd))finish(w,0,error);}finally{release?.();}})();return 0;} /*one native call, as command() holds it*/
  w.busy=true;const release=messagePlatform.holdModal?.()??null,previous=w.activeCommand;w.activeCommand=wp&65535;void (async()=>{try{await w.procedureAsync(w.hwnd,0x111,wp,lp);}catch(error){if(dialogs.has(w.hwnd))finish(w,0,error);}finally{w.activeCommand=previous;release?.();w.busy=false;}})();return 0;}
 // A message posted to a modal dialog is dispatched by its own DialogBox loop; the page's message pump stays
 // suspended while a native task holds the save boundary. WM_COMMAND (TrackPopupMenu's row, the Petz Profile's
 // Family Tree generations) runs as one of the dialog's commands once the poster has returned.
 function postMessageA(hwnd,message,wp,lp){const w=dialogs.get(hwnd);if(!w?.modal||message!==0x111)return other('postMessageA',[hwnd,message,wp,lp]);doc.defaultView.setTimeout(()=>{if(dialogs.has(w.hwnd)&&!w.ending)void command(w,wp,nil(lp)?null:{hwnd:lp});},0);return true;}
 function sendMessageA(hwnd,message,wp,lp){const c=controls.get(hwnd);if(c)return controlMessage(c,message,wp,lp);const w=dialogs.get(hwnd);if(!w)return other('sendMessageA',[hwnd,message,wp,lp]);if(message===0x400)return w.defaultId?(0x534b0000|w.defaultId):0; /*DM_GETDEFID: DC_HASDEFID, used by the application camera shortcut*/if(message===0x401){w.defaultId=wp&65535;return 1;}return call(w,message,wp,lp);}
 // GetWindowTextLengthA sends WM_GETTEXTLENGTH to same-process controls.
 // https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getwindowtextlengtha
 function getWindowTextLengthA(hwnd){const c=controls.get(hwnd);if(!c)return other('getWindowTextLengthA',[hwnd]);return c.edit&&c.wndproc!==EDIT_DEFAULT&&c.wndproc!==WINDOW_DEFAULT?subclassed(c,0xe,0,0):controlMessage(c,0xe,0,0);}
 function getDlgItem(hwnd,id){return lookup(hwnd,id)?.hwnd??(dialogs.has(hwnd)?null:other('getDlgItem',[hwnd,id]));}
 function getDlgItemTextA(hwnd,id,out,max){const c=lookup(hwnd,id);if(!c){if(!dialogs.has(hwnd))return other('getDlgItemTextA',[hwnd,id,out,max]);if(max>0)bytes(out)[0]=0;return 0;}const value=c.edit?editText(c):c.text,b=bytes(out),n=Math.min(value.length,Math.max(0,max-1));if(max>b.length)fail('text output capacity');for(let i=0;i<n;i++)b[i]=nativeAnsiByte(value.charCodeAt(i));if(max>0)b[n]=0;return n;}
 function getDlgItemInt(hwnd,id,translated,signed){const c=lookup(hwnd,id);if(!c)return dialogs.has(hwnd)?(nil(translated)?0:(output(translated,[0]),0)):other('getDlgItemInt',[hwnd,id,translated,signed]);const match=/^\s*([+-]?\d+)/.exec(c.text),value=match?Number(match[1]):NaN,valid=Number.isInteger(value)&&value>=(signed?-2147483648:0)&&value<=(signed?2147483647:4294967295);if(!nil(translated))output(translated,[Number(valid)]);return valid?(signed?value|0:value>>>0):0;}
 function enableWindow(hwnd,enabled){if(nil(hwnd))return 0;const c=controls.get(hwnd);if(!c)return other('enableWindow',[hwnd,enabled]);const previous=!c.enabled;c.enabled=Boolean(enabled);c.node.disabled=!c.enabled;c.scrollBar?.enable(c.enabled);if(c.item.className.ordinal===130||(c.item.className.ordinal===128&&(c.item.style&15)===7))c.node.classList.toggle('nd-disabled',!c.enabled);return Number(previous);}
 function setFocus(hwnd){const c=controls.get(hwnd);if(!c)return other('setFocus',[hwnd]);const before=[...controls.values()].find(x=>x.node===doc.activeElement)?.hwnd??null;if(c.enabled){if(c.dialog.shown)c.node.focus();else c.dialog.pendingFocus=c;}return before;} //a dialog joins the page after WM_INITDIALOG
 function getWindowRect(hwnd,out){const c=controls.get(hwnd);if(!c)return dialogs.has(hwnd)?windowPlatform.hostServices.getWindowRect(hwnd,out):other('getWindowRect',[hwnd,out]);const temp=memory.registerStackStorage(new Uint8Array(16));try{windowPlatform.hostServices.getWindowRect(c.dialog.hwnd,temp);const d=new DataView(temp.buffer,temp.byteOffset,16),x=d.getInt32(0,true)+c.dialog.frame.left+c.local.x,y=d.getInt32(4,true)+c.dialog.frame.top+c.local.y;output(out,[x,y,x+c.local.width,y+c.local.height]);return 1;}finally{memory.releaseStackStorage(temp);}}
 function moveWindow(hwnd,x,y,width,height,repaint){const w=dialogs.get(hwnd);if(!w)return other('moveWindow',[hwnd,x,y,width,height,repaint]);if(!w.modal){windowPlatform.hostServices.setWindowPos(hwnd,0,x,y,width,height,0x14);if(repaint)paint(w);return 1;}const raw=memory.registerStackStorage(new Uint8Array(44));try{output(raw,[44,0,1,-1,-1,-1,-1,x,y,x+width,y+height]);windowPlatform.hostServices.setWindowPlacement(hwnd,raw);}finally{memory.releaseStackStorage(raw);}if(repaint)paint(w);return 1;}
 function showWindow(hwnd,command){if(nil(hwnd))return 0;const c=controls.get(hwnd);if(c)return windowPlatform.hostServices.showWindow(hwnd,command);const w=dialogs.get(hwnd);if(w){const result=windowPlatform.hostServices.showWindow(hwnd,command);w.shown=windowPlatform.hostServices.isWindowVisible(hwnd);if(!w.modal&&w.shown)queuePaint(w);return result;}return other('showWindow',[hwnd,command]);}
 function screenToClient(hwnd,point){const b=bytes(point),d=new DataView(b.buffer,b.byteOffset,b.length);if(!dialogs.has(hwnd)){if(fallback.screenToClient)return fallback.screenToClient(hwnd,point);const origin={x:0,y:0};if(!fallback.clientToScreen?.(hwnd,origin))return 0;d.setInt32(0,d.getInt32(0,true)-origin.x,true);d.setInt32(4,d.getInt32(4,true)-origin.y,true);return 1;}const p={x:0,y:0};windowPlatform.hostServices.clientToScreen(hwnd,p);d.setInt32(0,d.getInt32(0,true)-p.x,true);d.setInt32(4,d.getInt32(4,true)-p.y,true);return 1;}
 function inflateRect(raw,x,y){const b=bytes(raw),d=new DataView(b.buffer,b.byteOffset,b.length);for(const [i,delta]of [[0,-x],[4,-y],[8,x],[12,y]])d.setInt32(i,(d.getInt32(i,true)+delta)|0,true);return 1;}
 function getClientRect(hwnd,out){const c=controls.get(hwnd);if(!c)return other('getClientRect',[hwnd,out]);output(out,[0,0,c.ownerList?(c.node.clientWidth||c.local.width-(c.node.classList.contains('nd-sunken')?4:0)-(c.item.style&0x200000?16:0)):c.local.width,c.ownerList?(c.node.clientHeight||c.local.height-(c.node.classList.contains('nd-sunken')?4:0)):c.local.height]);return 1;}
 function setCheck(c,state){c.checked=state?1:0;c.node.setAttribute('aria-checked',c.checked?'true':'false');}
 // BS_AUTORADIOBUTTON: its group runs from the WS_GROUP control before it to the next WS_GROUP control.
 function checkRadio(c){const list=c.dialog.children;let first=list.indexOf(c);while(first>0&&!(list[first].item.style&0x20000))first--;for(let i=first;i<list.length;i++){const x=list[i];if(i>first&&x.item.style&0x20000)break;if(x.radio&&x!==c)setCheck(x,0);}setCheck(c,1);}
 function checkbox(hwnd,id){const c=lookup(hwnd,id);if(!c||c.checked===undefined)fail('original BS_AUTOCHECKBOX or BS_AUTORADIOBUTTON control');return c;}
 // SetScrollInfo on a ScrollBar control (SB_CTL): SIF_RANGE (1), SIF_PAGE (2) and SIF_POS (4); the position is kept inside
 // the range, as Windows keeps it, and returned.
 function setScrollInfo(hwnd,bar,raw,redraw){const c=controls.get(hwnd);if(!c)return other('setScrollInfo',[hwnd,bar,raw,redraw]);if(c.scroll===undefined||bar!==2)fail('SB_CTL ScrollBar control');const b=bytes(raw),d=new DataView(b.buffer,b.byteOffset,b.length),mask=d.getUint32(4,true);if(d.getUint32(0,true)!==0x1c||!mask||(mask&~7))fail('SIF_RANGE, SIF_PAGE or SIF_POS SCROLLINFO');c.scroll=c.scrollBar.set({mask,min:d.getInt32(8,true),max:d.getInt32(12,true),page:d.getUint32(16,true),pos:d.getInt32(20,true)});return c.scroll;}
 function checkDlgButton(hwnd,id,state){if(!dialogs.has(hwnd))return other('checkDlgButton',[hwnd,id,state]);if(!lookup(hwnd,id))return 0;if(state!==0&&state!==1)fail('BST_CHECKED or BST_UNCHECKED');setCheck(checkbox(hwnd,id),state);return 1;}
 function isDlgButtonChecked(hwnd,id){if(!dialogs.has(hwnd))return other('isDlgButtonChecked',[hwnd,id]);return checkbox(hwnd,id).checked;}
 // MapDialogRect converts dialog units with the template font's base units.
 function mapDialogRect(hwnd,raw){const w=dialogs.get(hwnd);if(!w)return other('mapDialogRect',[hwnd,raw]);const b=bytes(raw),d=new DataView(b.buffer,b.byteOffset,16),u=w.units;output(raw,[u.x(d.getInt32(0,true)),u.y(d.getInt32(4,true)),u.x(d.getInt32(8,true)),u.y(d.getInt32(12,true))]);return 1;}
 // ClientToScreen of a dialog control (GetClientRectGlobal 405370 on the Petz Photo
 // picture box): the dialog client's screen origin plus the control's position.
 function clientToScreen(hwnd,point){
  const c=controls.get(hwnd);if(!c)return other('clientToScreen',[hwnd,point]);
  const origin={x:0,y:0};if(!windowPlatform.hostServices.clientToScreen(c.dialog.hwnd,origin))return 0;
  const b=bytes(point);if(b instanceof Uint8Array){const d=new DataView(b.buffer,b.byteOffset,8);d.setInt32(0,(d.getInt32(0,true)+origin.x+c.local.x)|0,true);d.setInt32(4,(d.getInt32(4,true)+origin.y+c.local.y)|0,true);}
  else{point.x=(point.x+origin.x+c.local.x)|0;point.y=(point.y+origin.y+c.local.y)|0;}
  return 1;
 }
 // InvalidateRect on a dialog (the Petz Photo picture box, 418900, and its
 // WM_ACTIVATEAPP): with bErase, its WM_ERASEBKGND is DefDlgProc's COLOR_3DFACE
 // fill, so the dialog canvas is cleared there and the dialog face beneath shows.
 function invalidateRect(hwnd,rect,erase){
  const w=dialogs.get(hwnd);if(!w)return other('invalidateRect',[hwnd,rect,erase]);
  if(erase!==0&&erase!==false){const ctx=w.canvas.getContext('2d');if(rect===null||rect===0)ctx.clearRect(0,0,w.canvas.width,w.canvas.height);else{const b=bytes(rect),d=new DataView(b.buffer,b.byteOffset,16),l=d.getInt32(0,true),t=d.getInt32(4,true);ctx.clearRect(l,t,d.getInt32(8,true)-l,d.getInt32(12,true)-t);}}
  const result=windowPlatform.hostServices.invalidateRect(hwnd,rect,0);
  // Windows sends the WM_PAINT once the thread's queue is empty: one UpdateWindow after this task.
  if(!w.updatePending){w.updatePending=true;doc.defaultView.setTimeout(()=>{w.updatePending=false;if(!dialogs.has(hwnd)||w.ending)return;try{windowPlatform.hostServices.updateWindow(hwnd);}catch(error){finish(w,0,error);}},0);}
  return result;
 }
 // SetWindowPos on a dialog or one of its controls; controls keep client coordinates.
 function setWindowPos(hwnd,after,x,y,cx,cy,flags){
  const c=controls.get(hwnd);if(!c&&!dialogs.has(hwnd))return other('setWindowPos',[hwnd,after,x,y,cx,cy,flags]);
  // A control placed at HWND_TOP (the Postcards box 0x51c, 417010: hWndInsertAfter 0, SWP_FRAMECHANGED)
  // goes to the top of its siblings; a frame change has nothing to recalculate for a control here.
  if(c&&!(flags&4)){if(!nil(after)||(flags&~0x33))fail('SetWindowPos of a control at HWND_TOP');c.dialog.client.appendChild(c.node);flags=(flags&~0x20)|4;}
  // A dialog's SWP_SHOWWINDOW shows it after the move (the Editor's slider: SWP_NOSIZE|SWP_NOZORDER|SWP_NOACTIVATE|
  // SWP_SHOWWINDOW|SWP_NOOWNERZORDER, 0x255); owner Z order is not modelled.
  const show=!c&&Boolean(flags&0x40);if(!c)flags&=~0x240;
  const r=windowPlatform.hostServices.setWindowPos(hwnd,after,x,y,cx,cy,flags);if(show)showWindow(hwnd,5);
  if(c){if(!(flags&2)){c.local.x=x;c.local.y=y;}if(!(flags&1)){c.local.width=cx;c.local.height=cy;}}
  return r;
 }
 function beginPaint(hwnd,raw){const w=dialogs.get(hwnd);if(!w)return other('beginPaint',[hwnd,raw]);if(paints.has(raw))fail('distinct paint ownership');const dc=surface.hostServices.getDC(hwnd);memory.bytes(raw).fill(0,0,64);memory.writePointer(raw,0,dc);output(memory.bytes(raw,8,16),[0,0,w.canvas.width,w.canvas.height]);paints.set(raw,{w,dc});w.paintDepth++;return dc;}
 function endPaint(hwnd,raw){const w=dialogs.get(hwnd);if(!w)return other('endPaint',[hwnd,raw]);const p=paints.get(raw);if(p?.w!==w)fail('matching paint owner');surface.hostServices.releaseDC(hwnd,p.dc);paints.delete(raw);w.paintDepth--;return 1;}
 // GetOpenFileNameA with OFN_EXPLORER | OFN_ENABLETEMPLATE | OFN_ENABLEHOOK (the Editor's Browse, 10013cb0): comdlg32's
 // Explorer Open window, which belongs to Windows and not to the game, is built here. The game's template
 // (intent.template in intent.module) becomes its WS_CHILD dialog with the hook (intent.hook) as its procedure, and
 // Windows' controls fill the template's stc32 (0x45f) rectangle: Look in (cmb2 0x471, the one folder this window
 // shows), the file list (lst1 0x460, LBS_EXTENDEDSEL with OFN_ALLOWMULTISELECT), File name (edt1 0x480), Files of type
 // (cmb1 0x470, the filter rows), Open and Cancel. Port addition: Add Files... (0x7f00) asks the page for files
 // (services.addFiles), which then join the folder and are chosen; a status line (0x7f01) says when a name is not there
 // (OFN_FILEMUSTEXIST). A change of the chosen rows writes the edit as Windows does ("name", or "\"a\" \"b\"" in list
 // order for several) and then sends WM_NOTIFY CDN_SELCHANGE to the hook; the hook also gets CDN_INITDONE and
 // CDN_FOLDERCHANGE after its WM_INITDIALOG, and CDN_FILEOK on Open. GetParent of the hook's window is the Open window.
 // The answer is the chosen names in the edit's order, or null for Cancel; the caller owns the folder and the current
 // directory (services.listFiles lists the folder's names that match the filter).
 const OPEN_ADD=0x7f00,OPEN_STATUS=0x7f01;
 function openFileName(intent,{listFiles,addFiles}){
  const child=resource(intent.module,intent.template);if(!child)fail('the Open hook template');const stc=child.controls.find(c=>c.id===0x45f);if(!stc)fail('stc32 in the Open hook template');
  const multiple=Boolean(intent.multiple),W=stc.width,ctl=(kind,id,style,x,y,width,height,title='')=>({helpId:0,style:(0x50000000|style)>>>0,exStyle:0,x:stc.x+x,y:stc.y+y,width,height,id,className:{ordinal:kind},title});
  const filters=[];{const parts=String(intent.filter??'').split('\0');for(let i=0;i+1<parts.length&&parts[i];i+=2)filters.push({label:parts[i],patterns:parts[i+1].split(';').filter(Boolean)});}
  const template={extended:true,helpId:0,style:0x80c808c4,exStyle:0,x:0,y:0,width:child.width,height:child.height,menu:'',className:'',title:intent.title||'Open',font:child.font,controls:[
   ctl(130,0x443,0,0,2,42,8,'Look &in:'),ctl(133,0x471,0x210003,44,0,126,60),ctl(128,OPEN_ADD,0x10000,W-72,0,72,14,'Add Files...'),
   ctl(131,0x460,0xa10101|(multiple?0x800:0),0,18,W,68),
   ctl(130,0x442,0,0,92,46,8,'File &name:'),ctl(129,0x480,0x810080,50,90,W-108,12),ctl(128,1,0x10001,W-54,89,54,14,'&Open'),
   ctl(130,0x441,0,0,110,46,8,'Files of &type:'),ctl(133,0x470,0x210003,50,108,W-108,60),ctl(128,2,0x10000,W-54,107,54,14,'Cancel'),
   ctl(130,OPEN_STATUS,0,0,124,W,8)]};
  let w=null,hook=null,files=[],answer=null;const item=id=>lookup(w.hwnd,id);
  const notify=code=>{const h=hook&&dialogs.get(hook);if(!h||h.ending)return;const raw=memory.registerStackStorage(new Uint8Array(20));try{memory.writePointer(raw,0,w.hwnd);const d=new DataView(bytes(raw).buffer,bytes(raw).byteOffset,20);d.setInt32(4,0,true);d.setInt32(8,code,true);memory.writePointer(raw,12,null);memory.writePointer(raw,16,null);call(h,0x4e,0,raw);}finally{memory.releaseStackStorage(raw);}}; //OFNOTIFY {hwndFrom, idFrom, code, lpOFN, pszFile}
  const fill=()=>{const list=item(0x460);controlMessage(list,0x184,0,0);files=listFiles(filters[0]?.patterns??['*.*']);for(const name of files)controlMessage(list,0x180,0,name);};
  const chosen=()=>item(0x460).items.flatMap((row,i)=>row.getAttribute('aria-selected')==='true'?[files[i]]:[]);
  const show=names=>{controlMessage(item(0x480),12,0,names.length===1?names[0]:names.map(n=>`"${n}"`).join(' '));controlMessage(item(OPEN_STATUS),12,0,'');notify(-602);}; //CDN_SELCHANGE
  // The edit's names as the Open button reads them: quoted names, or the whole text as one name.
  const parse=value=>{const quoted=[...value.matchAll(/"([^"]*)"/g)].map(m=>m[1]).filter(Boolean);return quoted.length?quoted:value.trim()?[value.trim()]:[];};
  function open(){const names=parse(editText(item(0x480)));if(!names.length)return;const found=names.map(n=>files.find(f=>nativeAnsiDisplay(f).toLowerCase()===n.toLowerCase()));const missing=names.find((_,i)=>!found[i]);
   if(missing!==undefined||(!multiple&&names.length>1)){controlMessage(item(OPEN_STATUS),12,0,missing!==undefined?`${missing}: File not found.`:'Choose one file.');return;}
   notify(-606);if(!dialogs.has(w.hwnd)||w.ending)return;answer=found;finish(w,1);} //CDN_FILEOK
  function procedure(hwnd,message,wp){
   if(message===0x110){w=dialogs.get(hwnd);w.element.dataset.nativeExplorerOpen='true';fill();controlMessage(item(0x471),0x143,0,'Uploads');controlMessage(item(0x471),0x14e,0,0);for(const f of filters)controlMessage(item(0x470),0x143,0,`${f.label}`);controlMessage(item(0x470),0x14e,0,0);
    hook=createDialog(intent.module,intent.template,hwnd,intent.hook,intent.param??0,false,{host:w});if(nil(hook))fail('the Open hook dialog');notify(-601);notify(-603);return 1;} //CDN_INITDONE, CDN_FOLDERCHANGE
   if(message!==0x111)return 0;const id=wp&65535,code=wp>>>16;
   if(id===0x460&&code===1)show(chosen());else if(id===0x460&&code===2||id===1&&code===0)open();else if(id===2&&code===0){answer=null;finish(w,0);}
   return 0;}
  async function procedureAsync(hwnd,message,wp,lp){if(message!==0x111||(wp&65535)!==OPEN_ADD)return procedure(hwnd,message,wp,lp);
   const added=await addFiles();if(!dialogs.has(hwnd)||w.ending||!added?.length)return 0;fill();const list=item(0x460);files.forEach((f,i)=>{if(added.some(a=>a.toLowerCase()===f.toLowerCase()))list.items[i].setAttribute('aria-selected','true');});if(!multiple){const first=chosen()[0];list.items.forEach((row,i)=>row.setAttribute('aria-selected',String(files[i]===first)));}show(chosen());return 0;}
  return Promise.resolve(createDialog(intent.module,null,intent.parent??null,null,0,true,{template,resolved:{procedure,procedureAsync}})).then(()=>answer);
 }
 const getParent=hwnd=>{const w=dialogs.get(hwnd);if(w)return w.host?.hwnd??null;const c=controls.get(hwnd);return c?c.dialog.hwnd:null;}; //a dialog's own windows only (ownsWindow)
 return{sendFinalMessageA,openFileName,getParent,ownsWindow:hwnd=>dialogs.has(hwnd)||controls.has(hwnd),hostServices:{postMessageA,getWindowLongA,setWindowLongA,callWindowProcA,getWindowTextLengthA,messageBeep:()=>1, //browsers expose no system alert sound; the rejected character is still dropped
 dialogBoxParamA,createDialogParamA,invalidateRect,clientToScreen,destroyWindow:hwnd=>{const w=dialogs.get(hwnd);return w&&!w.modal?finish(w,0):other('destroyWindow',[hwnd]);},isWindow:hwnd=>dialogs.has(hwnd)||controls.has(hwnd)||Boolean(fallback.isWindow?.(hwnd)),endDialog:(hwnd,result)=>{const w=dialogs.get(hwnd);return w?finish(w,result):other('endDialog',[hwnd,result]);},getDlgItem,getDlgItemTextA,getDlgItemInt,setDlgItemTextA:(hwnd,id,text)=>{const c=lookup(hwnd,id);return c?controlMessage(c,12,0,text):dialogs.has(hwnd)?0:other('setDlgItemTextA',[hwnd,id,text]);},
 // SetDlgItemInt: WM_SETTEXT with the decimal value, signed or unsigned (the Editor's bounciness 0x4e1 is unsigned).
 setDlgItemInt:(hwnd,id,value,signed)=>{const c=lookup(hwnd,id);return c?controlMessage(c,12,0,String(signed?value|0:value>>>0)):dialogs.has(hwnd)?0:other('setDlgItemInt',[hwnd,id,value,signed]);},sendMessageA,sendDlgItemMessageA:(hwnd,id,m,w,l)=>{const c=lookup(hwnd,id);return c?controlMessage(c,m,w,l):dialogs.has(hwnd)?0:other('sendDlgItemMessageA',[hwnd,id,m,w,l]);},enableWindow,setFocus,showWindow,screenToClient,inflateRect,getWindowRect,moveWindow,beginPaint,endPaint,getClientRect,mapDialogRect,setWindowPos,checkDlgButton,isDlgButtonChecked,setScrollInfo,setWindowTextA:(hwnd,title)=>{const c=controls.get(hwnd);if(c)return controlMessage(c,12,0,title); /*SetWindowTextA on a control sends WM_SETTEXT*/const w=dialogs.get(hwnd);if(!w)return other('setWindowTextA',[hwnd,title]);changeTitle(w,ansi(title));return 1;}},diagnostics:()=>({dialogs:dialogs.size,controls:controls.size,paints:paints.size}),element:hwnd=>dialogs.get(hwnd)?.element??controls.get(hwnd)?.node??null,
  dialog:hwnd=>{const w=dialogs.get(hwnd);return w?{module:w.module,id:w.id,entry:w.entry}:null;},controlSize:(hwnd,id)=>{const c=lookup(hwnd,id);return c?{width:c.local.width,height:c.local.height}:null;}};
}


// Native windows own their menu messages. A dialog WM_COMMAND can begin a
// continuation and must enter the dialog's final-message handler exactly once.
export function createBrowserDialogMenuDispatch({windows,world,dialogs}){
 return (hwnd,message,wParam,lParam)=>{
  if(windows.windowElement(hwnd))return windows.sendMessage(hwnd,message,wParam,lParam);
  if(message===0x111)return dialogs.sendFinalMessageA(hwnd,message,wParam,lParam);
  return world.sendMessageA(hwnd,message,wParam,lParam);
 };
}
