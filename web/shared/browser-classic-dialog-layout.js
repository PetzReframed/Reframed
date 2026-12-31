import {smallGameControlsMedia} from './browser-game-area.js';
// Laying out an original dialog template as a classic Windows dialog: the part
// that needs no Win32 message loop, shared by both games.
// Petz 5's dialog platform (web/petz/browser-intro-dialog-platform.js) calls the
// first group of functions for every native dialog it creates: the dialog units
// of the template font, the element, parts, classes and rectangle of each
// control, the look of a Static and the caption bar with its close button.
// layoutClassicDialog and classicFlowDialog apply the same functions to a
// page-owned <dialog> element (Oddballz): its controls are the page's own
// elements, placed where the original template puts them; the page keeps their
// listeners, so what each control does is unchanged.
import {installClassicDialogStyle,classicDialogFrame,classicDialogFont,classicLabel,browserCaptionMove,browserDialogArea} from './browser-classic-dialog-style.js';
import {browserWindowGrip} from './browser-window-resize.js';

// Dialog units to pixels: a horizontal unit is a quarter of the font's base
// width and a vertical unit an eighth of its base height (MapDialogRect). A face
// without classic base units is measured.
export function classicDialogUnits(doc,font,fail=detail=>{throw Error(`Classic dialog requires ${detail}.`);}){
 const f=classicDialogFont(font);let base=f.classic;
 if(!base){const ctx=doc.createElement('canvas').getContext('2d');ctx.font=f.css;const metrics=ctx.measureText('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz');base={x:Math.floor((metrics.width/26+1)/2),y:Math.ceil(metrics.fontBoundingBoxAscent+metrics.fontBoundingBoxDescent)};if(base.x<=0||base.y<=0)fail('measured dialog font metrics');}
 return{font:f.css,spacing:f.spacing,line:base.y,x:n=>Math.round(n*base.x/4),y:n=>Math.round(n*base.y/8)};
}
// The classic look of a control from its class (128 Button, 129 Edit, 130
// Static, 131 ListBox, 132 ScrollBar, 133 ComboBox, or a class name) and styles:
// BS_GROUPBOX, BS_AUTOCHECKBOX/BS_AUTORADIOBUTTON, BS_OWNERDRAW and
// BS_DEFPUSHBUTTON buttons; DS_3DLOOK gives a WS_BORDER control WS_EX_CLIENTEDGE.
export function classicControlLook(kind,style,exStyle){
 const button=kind===128,b=style&15,group=button&&b===7,box=button&&(b===3||b===9),ownerDraw=button&&b===11,sunken=!button&&(Boolean(style&0x800000)||Boolean(exStyle&0x200));
 const className=button?(group?'nd-group':box?(b===9?'nd-check nd-radio':'nd-check'):ownerDraw?'nd-owner':b===1?'nd-push nd-default':'nd-push'):kind===129||kind===133?'nd-edit':kind===131?'nd-list':kind===132?'nd-scrollbar':'nd-static';
 return{group,box,ownerDraw,sunken,scroll:Boolean(style&0x200000)&&(kind===129||kind===131),className};
}
export function classicControlElement(doc,kind,group,multiline){return doc.createElement(kind===128&&!group?'button':kind===129?(multiline?'textarea':'input'):kind===133?'select':'div');}
// A check box, radio button or group box keeps its text in a label part beside its box or frame part.
export function classicControlParts(doc,node,box){const part=doc.createElement('span'),label=doc.createElement('span');part.className=box?'nd-box':'nd-frame';label.className=box?'nd-text':'nd-label';node.append(part,label);return label;}
// A control's client rectangle in pixels: a combo box is one line and its edges high; a plain list without
// LBS_NOINTEGRALHEIGHT shows whole rows.
export function classicControlRect(u,kind,item,sunken){
 const local={x:u.x(item.x),y:u.y(item.y),width:u.x(item.width),height:u.y(item.height)};
 if(kind===133)local.height=u.line+6;
 if(kind===131&&!(item.style&0x120)){const edges=sunken?4:0;local.height=Math.floor((local.height-edges)/u.line)*u.line+edges;}
 return local;
}
// SS_CENTER, SS_RIGHT, SS_SIMPLE, SS_LEFTNOWORDWRAP, SS_*RECT, SS_*FRAME, SS_SUNKEN; a rectangle or frame without
// SS_NOTIFY answers WM_NCHITTEST with HTTRANSPARENT.
export function classicStaticLook(node,style,sunken){
 const type=style&31;
 if(type===1||type===2)node.style.textAlign=type===1?'center':'right';if(type===11||type===12)node.style.whiteSpace='pre';if(type>=4&&type<=6)node.style.background=['#000','#808080','#fff'][type-4];if(type>=7&&type<=9)node.style.border=`1px solid ${['#000','#808080','#fff'][type-7]}`;if(style&0x1000)node.classList.add('nd-static-sunken');if(sunken)node.style.padding='2px';if(type>=4&&type<=9&&!(style&0x100))node.style.pointerEvents='none';
}
// The caption bar inside the frame: the title part and, with WS_SYSMENU, the close button.
export function classicDialogCaption(title,caption,close,frame,closeLabel){
 title.className=close?'nd-caption nd-has-close':'nd-caption';Object.assign(title.style,{position:'absolute',left:`${frame.border}px`,top:`${frame.border}px`,right:`${frame.border}px`});title.appendChild(caption);
 if(close){close.type='button';close.className='nd-close';close.tabIndex=-1;close.setAttribute('aria-label',closeLabel);title.appendChild(close);}
}
// A template window resized by its size grip (port addition, browser-window-resize.js: the dialogs of both games that
// a menu or a window's button opens). The window is larger than its template by what the grip adds; its controls keep
// their template places, as in the original, except:
// - its bottom buttons: a row of push buttons (BS_PUSHBUTTON, BS_DEFPUSHBUTTON) under which nothing stands but buttons
//   that move too (OK, Cancel, Help and the like, in a row or in a column; the lowest row first) keeps its distance
//   from the bottom edge and its horizontal place. A push button inside a group box belongs to that group and stays;
// - its panes, the list boxes and multiline edits (and a control the page makes a scrolling text, grow), take the
//   added height, and whatever stands below a pane moves down with the bottom edge, so that nothing is covered;
// - whatever stands below a control that moves moves with it.
// Below means lower and overlapping across. The rule reads the template's places only, hidden controls included, so a
// control the game or the page shows later stands where its row has gone (Oddballz's Help button in General Options'
// column). A control placed below the template's client area decides nothing, but it moves when it stands below a
// pane or a moving control. controls: {item, local, grow}, local being the control's rectangle in the client area, in
// pixels; height: the client area's height in the template. Answers {bottom, grow}: the controls that move, the panes
// that grow.
export function classicTemplateReflow(controls,height){
 const kind=c=>c.item.className?.ordinal,type=c=>c.item.style&15,end=c=>c.local.y+c.local.height;
 const below=(a,c)=>c!==a&&c.local.y>=end(a)&&c.local.x<a.local.x+a.local.width&&a.local.x<c.local.x+c.local.width;
 const inside=(c,g)=>{const x=c.local.x+c.local.width/2,y=c.local.y+c.local.height/2;return x>=g.local.x&&x<g.local.x+g.local.width&&y>=g.local.y&&y<end(g);};
 const placed=controls.filter(c=>c.local.y<height),groups=placed.filter(c=>kind(c)===128&&type(c)===7),moving=new Set(),rows=[];
 for(const c of placed.filter(c=>kind(c)===128&&type(c)<2&&!groups.some(g=>inside(c,g)))){const row=rows.find(r=>r.some(o=>o.local.y<end(c)&&c.local.y<end(o)));if(row)row.push(c);else rows.push([c]);}
 rows.sort((a,b)=>Math.max(...b.map(end))-Math.max(...a.map(end)));
 for(const row of rows)if(row.every(c=>placed.every(o=>!below(c,o)||moving.has(o))))for(const c of row)moving.add(c);
 const panes=placed.filter(c=>c.grow===true||kind(c)===131||kind(c)===129&&Boolean(c.item.style&4));
 for(const pane of panes)for(const c of controls)if(below(pane,c))moving.add(c);
 for(let more=true;more;){more=false;for(const m of [...moving])for(const c of controls)if(!moving.has(c)&&below(m,c)){moving.add(c);more=true;}}
 return{bottom:controls.filter(c=>moving.has(c)),grow:panes.filter(pane=>!moving.has(pane))};
}

// Page-owned dialogs. Their extra rules: a wrapper of the page (a form row, a
// field set) marked nd-flat makes no box of its own, so the controls inside it
// are placed against the dialog's client area and still disappear with it; a
// <label> check box and its <input>; a number field without spin buttons; a
// range input drawn as a horizontal scroll bar (track and thumb, no arrows); a
// list of <label> rows with the selection bar of a list box.
const FACE='#d4d0c8',DITHER=`repeating-conic-gradient(${FACE} 0 25%,#fff 0 50%) 0 0/2px 2px`;
const pageStyles=new WeakSet(),states=new WeakMap();
// The page's title element inside the caption bar takes the caption's own text style, whatever the page gives headings.
const HEADING=Object.freeze({display:'inline',margin:'0',font:'inherit',color:'inherit'});
function installPageDialogStyle(doc){
 if(pageStyles.has(doc))return;const f=classicDialogFont(),sheet=new doc.defaultView.CSSStyleSheet(),W='.nd-window',F='dialog[data-classic-flow]';
 sheet.replaceSync(`
${W} .nd-flat{display:contents}
${W} .nd-flat>legend{display:none}
dialog${W}[data-native-dialog-id] [hidden],${F} [hidden]{display:none!important}
dialog${W}[data-native-dialog-id]{padding:0;max-width:none;max-height:none;color-scheme:light}
${W} .nd-caption>:is(h2,h3){display:inline;margin:0;font:inherit;color:inherit}
${W} label.nd-check{white-space:nowrap}
${W} label.nd-check>input[type=checkbox]{margin-right:4px}
${W} label.nd-check>input[type=checkbox]:focus-visible{outline:none}
${W} label.nd-check>span{padding:0 1px;white-space:pre}
${W} label.nd-check:has(:focus-visible)>span{outline:1px dotted #000}
${W} label.nd-check:has(:disabled){color:#808080;text-shadow:1px 1px #fff}
${W} input[type=number].nd-edit{appearance:textfield;-moz-appearance:textfield}
${W} input[type=number].nd-edit::-webkit-inner-spin-button{appearance:none;margin:0}
${W} input[type=range].nd-scrollbar{background:${DITHER}}
${W} input[type=range].nd-scrollbar::-webkit-slider-runnable-track{height:100%;background:transparent;box-shadow:none}
${W} input[type=range].nd-scrollbar::-webkit-slider-thumb{width:16px;height:100%;margin-top:0}
${W} .nd-list>label{display:block;position:relative;padding:0 2px;white-space:pre;overflow:hidden}
${W} .nd-list>label>input{position:absolute;opacity:0;pointer-events:none}
${W} .nd-list>label:has(:checked){background:#0a246a;color:#fff}
${W} .nd-list>label:has(:focus-visible){outline:1px dotted #000;outline-offset:-1px}
${W} pre.nd-list{margin:0;font:inherit;white-space:pre-wrap}
${F}{padding:3px;max-width:calc(100vw - 16px);max-height:calc(100dvh - 16px);color-scheme:light;font:${f.css};letter-spacing:${f.spacing};line-height:13px}
${F}[open]{display:flex;flex-direction:column}
${F}>.nd-caption{flex:none;margin-bottom:1px}
${F}>.nd-scroll{flex:1 1 auto;min-height:0;overflow:auto;padding:7px 10px 10px}
${F} p{margin:0 0 8px}
${F} .nd-push,${F} .nd-push:hover:not(:disabled){height:23px;min-width:75px;padding:0 8px;margin:2px 3px 2px 0}
${F} .nd-pane{background:#fff;color:#000;padding:3px}
${smallGameControlsMedia(doc.defaultView)}{
 ${F}{box-sizing:border-box;width:480px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);font-size:16px;line-height:22px}
 ${F}>.nd-caption{height:auto;min-height:48px;padding:12px 52px 12px 8px;font-size:16px;line-height:22px;white-space:normal;overflow-wrap:anywhere}
 ${F} .nd-close,${F} .nd-close:hover:not(:disabled){width:44px;height:44px;background-position:18px 18px}
 ${F}>.nd-scroll{padding:12px}
 ${F} p,${F} label{font:inherit;overflow-wrap:anywhere}
 ${F} input[type=file]{display:block;box-sizing:border-box;width:100%;min-width:0;min-height:44px;font:inherit}
 ${F} input::file-selector-button{min-height:44px;font:inherit;white-space:normal}
 ${F} select{display:block;box-sizing:border-box;width:100%;height:44px;font:inherit;background-position:right 2px center}
 ${F} .nd-push,${F} .nd-push:hover:not(:disabled){font:inherit;line-height:22px;min-height:44px;height:auto;min-width:96px;max-width:100%;padding:10px 12px;margin:4px 8px 4px 0;white-space:normal}
}`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];pageStyles.add(doc);
}
// The caption's close button of a page-owned <dialog> is the dialog's own
// cancel request (what Escape sends a modal dialog): the page's cancel listener
// answers it as Cancel; a dialog without one closes.
function requestCancel(dialog){const event=new dialog.ownerDocument.defaultView.Event('cancel',{cancelable:true});if(dialog.dispatchEvent(event))dialog.close();}
const shown=node=>!node.disabled&&!node.closest?.('[hidden]')&&node.style.display!=='none';

// Lays a page-owned <dialog> out as the original template does (a template in
// the shape parseNativeDialogTemplate returns): the frame and caption of its
// styles, the client area and every control at its rectangle in dialog units.
// adopt(item,index) answers for each template control: false, the page does not
// show it; {node}, the page's own element is that control (it stays where it is
// in the document, with its listeners; focus names the element or a function
// giving the element that takes the keyboard when it differs; rect replaces the
// rectangle, in dialog units; size:false keeps the element's own size; grow:true
// makes it one of the window's panes, a scrolling text the template only frames); or
// null/{parent}, the control is created as the dialog platform creates it, inside
// parent or the client area: a Static or group box shows the template text, any
// other control is created disabled (the page has no action for it).
// heading is the page's title element (it becomes the caption text and the page
// may still change it); client an element of the page that becomes the client
// area (a form), else all the dialog's children move into a new one. flat lists
// wrappers that make no box (nd-flat); extras are port additions with a place in
// dialog units ({node,x,y,width,height}). anchor() gives the rectangle the
// template's position is measured from; without it, or with DS_CENTER, the
// window is centred. A window larger than the browser window is shown smaller,
// whole (port presentation, as the fitted game shows Petz 5's dialogs on a phone).
// Tab and Shift+Tab walk the WS_TABSTOP controls in template order; Enter
// outside a form presses the default button; Escape stays the <dialog>'s own.
// Calling it again for the same dialog lays out another template in the same
// window (a page of a walkthrough): the controls created before are removed.
// phone(width, height, outer, client): asked at each fit with the browser window's size, the dialog's own and its
// client area; a dialog that
// has another arrangement for that window (the Photo dialog's one column on a phone) makes it and answers true, and
// the fit above is left out; false, and whatever it changed must be as the layout left it.
// resizable (port addition): the size grip of the port's windows (browser-window-resize.js), made anew with each
// layout, so that the window is never smaller than this template; its controls follow classicTemplateReflow.
export function layoutClassicDialog(dialog,template,{id=null,heading=null,client=null,adopt=()=>null,extras=[],flat=[],closeLabel='Close window',onClose=null,anchor=null,area=null,phone=null,resizable=false}={}){
 const doc=dialog.ownerDocument,view=doc.defaultView;installClassicDialogStyle(doc);installPageDialogStyle(doc);
 const u=classicDialogUnits(doc,template.font),frame=classicDialogFrame(template.style,template.exStyle??0),outer={width:u.x(template.width)+frame.left+frame.right,height:u.y(template.height)+frame.top+frame.bottom};
 let state=states.get(dialog);
 if(state){for(const node of state.created)node.remove();for(const c of state.controls)c.node.classList.remove('nd-default');}
 else{
  const title=doc.createElement('div'),close=frame.close?doc.createElement('button'):null,caption=heading??doc.createElement('span');
  if(heading)Object.assign(heading.style,HEADING);classicDialogCaption(title,caption,close,frame,closeLabel);
  let clientArea=client;if(!clientArea){clientArea=doc.createElement('div');clientArea.append(...dialog.childNodes);dialog.appendChild(clientArea);}
  dialog.classList.add('nd-window');if(frame.border===3)dialog.classList.add('nd-frame3');else if(frame.border===1)dialog.classList.add('nd-frame1');
  if(frame.caption)dialog.insertBefore(title,dialog.firstChild);
  state={title,caption,close,client:clientArea,created:[],controls:[],defaultId:0,area,fit:()=>{}};states.set(dialog,state);
  close?.addEventListener('click',onClose??(()=>requestCancel(dialog)));
  if(frame.caption)browserCaptionMove(title,dialog,{area:()=>browserDialogArea(doc,state.area),buttons:close?[close]:[]});
  dialog.addEventListener('keydown',event=>{
   if(event.defaultPrevented||event.isComposing)return;const s=states.get(dialog);
   if(event.key==='Tab'){
    const stops=s.controls.filter(c=>c.item.style&0x10000&&c.item.style&0x10000000).map(c=>({c,node:typeof c.focus==='function'?c.focus():c.focus})).filter(x=>x.node&&shown(x.node));if(!stops.length)return;
    const i=stops.findIndex(x=>x.node===doc.activeElement||x.c.node.contains?.(doc.activeElement)),next=(i+(event.shiftKey?-1:1)+stops.length)%stops.length;stops[next].node.focus();event.preventDefault();
   }else if(event.key==='Enter'&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey){
    const target=event.target;if(['BUTTON','A','TEXTAREA','SELECT'].includes(target.tagName)||target.form)return;
    const c=s.controls.find(c=>c.kind===128&&c.id===s.defaultId);if(c&&shown(c.node)){event.preventDefault();if(!event.repeat)c.node.click();}
   }
  });
  const refitIfResized=()=>states.get(dialog).fit(true);
  view.addEventListener('resize',refitIfResized);
  view.visualViewport?.addEventListener('resize',refitIfResized);
  dialog.addEventListener('beforetoggle',event=>{if(event.newState==='open')refitIfResized();});
 }
 if(heading==null)state.caption.textContent=template.title;
 if(id!=null)dialog.dataset.nativeDialogId=String(id);
 Object.assign(dialog.style,{font:u.font,lineHeight:`${u.line}px`,letterSpacing:u.spacing,width:`${outer.width}px`,height:`${outer.height}px`});
 Object.assign(state.client.style,{position:'absolute',left:`${frame.left}px`,top:`${frame.top}px`,right:`${frame.right}px`,bottom:`${frame.bottom}px`,margin:'0',padding:'0',overflow:'hidden'});
 for(const node of flat)node.classList.add('nd-flat');
 const controls=[],created=[];let defaultId=0;
 template.controls.forEach((item,index)=>{
  const given=adopt(item,index);if(given===false)return;
  const kind=typeof item.className==='string'?item.className:item.className?.ordinal,b=item.style&15,group=kind===128&&b===7,multiline=kind===129&&Boolean(item.style&4),look=classicControlLook(kind,item.style,item.exStyle??0);
  let node=given?.node??null;const adopted=Boolean(node);
  if(adopted){node.classList.add(...look.className.split(' '));node.style.margin='0';}
  else{
   node=classicControlElement(doc,kind,group,multiline);node.className=look.className;const label=look.box||group?classicControlParts(doc,node,look.box):node;
   if(kind===129)node.value=item.title;else label.textContent=kind===128||kind===130&&!(item.style&0x80)?classicLabel(item.title):item.title;
   if(kind===128&&!group)node.type='button';if(kind!==130&&!group)node.disabled=true;
   if(look.box){node.setAttribute('role',b===9?'radio':'checkbox');node.setAttribute('aria-checked','false');}
   if(group){node.setAttribute('role','group');node.setAttribute('aria-label',label.textContent);node.style.pointerEvents='none';}
   if(!(item.style&0x10000000))node.style.display='none';
   (given?.parent??state.client).appendChild(node);created.push(node);
  }
  if(look.sunken)node.classList.add('nd-sunken');if(look.scroll)node.classList.add('nd-scroll');if(kind===133)node.classList.add('nd-combo');
  const r=given?.rect,local=r?{x:u.x(r.x),y:u.y(r.y),width:u.x(r.width),height:u.y(r.height)}:classicControlRect(u,kind,item,look.sunken);
  Object.assign(node.style,{position:'absolute',boxSizing:'border-box',left:`${local.x}px`,top:`${local.y}px`});
  if(given?.size!==false)Object.assign(node.style,{width:`${local.width}px`,height:`${local.height}px`,overflow:'hidden'});
  if(kind===130)classicStaticLook(node,item.style,look.sunken);
  if(item.style&0x200000&&(kind===131||multiline))node.style.overflowY='scroll';
  if(kind===128&&b===1)defaultId=item.id;
  node.dataset.nativeControlId=String(item.id);
  controls.push({id:item.id,index,item,kind,node,local,adopted,focus:given?.focus??node,grow:given?.grow===true});
 });
 for(const extra of extras){extra.node.classList.add('nd-static');Object.assign(extra.node.style,{position:'absolute',boxSizing:'border-box',left:`${u.x(extra.x)}px`,top:`${u.y(extra.y)}px`,width:`${u.x(extra.width)}px`,height:`${u.y(extra.height)}px`,margin:'0',overflow:'hidden'});}
 state.area=area;
 let fittedKey;
 const fit=(onlyIfResized=false)=>{
  // A mobile browser can update its visible viewport before delivering window.resize.
  // Check again on opening, preserving a dragged window when its viewport is unchanged.
  const visual=view.visualViewport,unzoomed=visual?.scale===1;
  const w=Math.min(view.innerWidth,doc.documentElement.clientWidth||view.innerWidth,unzoomed?visual.width:Infinity);
  const h=Math.min(view.innerHeight,doc.documentElement.clientHeight||view.innerHeight,unzoomed?visual.height:Infinity);
  const g=area?.()?.getBoundingClientRect?.();
  const inArea=g?.width>0&&g?.height>0?{left:Math.round(Math.max(0,g.left)),top:Math.round(Math.max(0,g.top)),right:Math.round(Math.min(w,g.right)),bottom:Math.round(Math.min(h,g.bottom))}:null;
  const bounds=inArea&&inArea.right-inArea.left>=160?(inArea.bottom-inArea.top>=Math.min(h,outer.height+16)?inArea:{...inArea,bottom:h}):{left:0,top:0,right:w,bottom:h};
  const key=`${w}x${h}:${bounds.left},${bounds.top},${bounds.right},${bounds.bottom}`;
  if(onlyIfResized&&key===fittedKey)return;
  fittedKey=key;
  if(phone?.(w,h,outer,state.client))return;
  const bw=bounds.right-bounds.left,bh=bounds.bottom-bounds.top;
  const scale=Math.min(1,(bw-16)/outer.width,(bh-16)/outer.height),shownWidth=outer.width*scale,shownHeight=outer.height*scale,box=template.style&0x800?null:anchor?.()??null;
  const hold=(n,low,high)=>Math.round(Math.max(low+8,Math.min(n,Math.max(low+8,high-8))));
  const left=hold(box?box.left+u.x(template.x)*scale:bounds.left+(bw-shownWidth)/2,bounds.left,bounds.right-shownWidth);
  const top=hold(box?box.top+u.y(template.y)*scale:bounds.top+(bh-shownHeight)/2,bounds.top,bounds.bottom-shownHeight);
  Object.assign(dialog.style,{position:'fixed',margin:'0',left:`${left}px`,top:`${top}px`,right:'auto',bottom:'auto',zIndex:'2',transformOrigin:'0 0',scale:scale<1?String(scale):''});
 };
 Object.assign(state,{created,controls,defaultId,fit});fit();
 if(resizable){
  const reflow=classicTemplateReflow(controls,u.y(template.height));state.grip?.remove();
  state.grip=browserWindowGrip(dialog,{area:()=>browserDialogArea(doc,state.area),resize:(width,height)=>{
   const extra=Math.max(0,height-outer.height);Object.assign(dialog.style,{width:`${width}px`,height:`${height}px`});
   for(const c of reflow.bottom)c.node.style.top=`${c.local.y+extra}px`;
   for(const c of reflow.grow)c.node.style.height=`${c.local.height+extra}px`;
  }});
 }
 return{dialog,client:state.client,title:state.title,caption:state.caption,close:state.close,units:u,frame,outer,controls,defaultId,fit};
}

// A page-owned <dialog> with no original template (a port addition): the same
// classic window as the port's panels and message boxes, with its content left
// in the page's own order under the caption. heading is the page's title
// element; buttons, combos, edits and panes (white sunken reading areas) are
// the page's elements that take the classic look. On a phone (below 1056
// pixels) it has 16-pixel text and 44-pixel buttons, as the port's pickers have.
// resizable: a reading window (Oddballz's Help) has the port windows' size grip (browser-window-resize.js); a
// question or a notice keeps its size, as a message box does.
export function classicFlowDialog(dialog,{heading=null,title='',closeLabel='Close window',onClose=null,buttons=[],combos=[],edits=[],panes=[],width=null,area=null,resizable=false}={}){
 const doc=dialog.ownerDocument,view=doc.defaultView;if(states.has(dialog))return states.get(dialog);
 installClassicDialogStyle(doc);installPageDialogStyle(doc);
 const bar=doc.createElement('div'),close=doc.createElement('button'),caption=heading??doc.createElement('span'),body=doc.createElement('div');
 if(heading==null)caption.textContent=title;else Object.assign(heading.style,HEADING);
 classicDialogCaption(bar,caption,close,{border:0},closeLabel);bar.style.position='relative';
 body.className='nd-scroll';body.append(...dialog.childNodes);dialog.append(bar,body);
 dialog.classList.add('nd-window','nd-frame3');dialog.dataset.classicFlow='true';if(width)dialog.style.width=`min(${width}px,calc(100vw - 16px))`;
 for(const node of buttons)node.classList.add('nd-push');for(const node of combos)node.classList.add('nd-combo');
 for(const node of edits)node.classList.add('nd-edit','nd-sunken');for(const node of panes)node.classList.add('nd-sunken','nd-scroll','nd-pane');
 close.addEventListener('click',onClose??(()=>requestCancel(dialog)));browserCaptionMove(bar,dialog,{area:()=>browserDialogArea(doc,area),buttons:[close]});
 if(resizable)browserWindowGrip(dialog,{area:()=>browserDialogArea(doc,area)});
 if(area){
  const place=()=>{
   const g=area()?.getBoundingClientRect?.();
   if(g?.width>=320&&g?.height>=360&&view?.innerWidth>0&&view?.innerHeight>0){
    const left=Math.max(0,Math.round(g.left)),top=Math.max(0,Math.round(g.top)),right=Math.max(0,Math.round(view.innerWidth-g.right)),bottom=Math.max(0,Math.round(view.innerHeight-g.bottom));
    if(left+right<view.innerWidth&&top+bottom<view.innerHeight){
     Object.assign(dialog.style,{left:left+'px',top:top+'px',right:right+'px',bottom:bottom+'px',maxHeight:`${Math.max(160,view.innerHeight-top-bottom-16)}px`});
     return;
    }
   }
   if(dialog.style?.right)Object.assign(dialog.style,{left:'',top:'',right:'',bottom:'',maxHeight:''});
  };
  dialog.addEventListener('beforetoggle',event=>{if(event.newState==='open')place();});
  view?.addEventListener?.('resize',()=>{if(dialog.open)place();});
 }
 const state={dialog,title:bar,caption,close,body};states.set(dialog,state);return state;
}
