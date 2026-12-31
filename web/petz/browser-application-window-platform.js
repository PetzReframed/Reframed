import {WIDE_ROOM_WIDTH,WIDE_ROOM_HEIGHT} from './wide-room-geometry.js';
import {createUiAvailability} from '../shared/ui-availability.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {browserCaptionDrag,moveBrowserNativeWindow} from '../shared/browser-caption-drag.js';
import {installClassicDialogStyle,classicPushButton,CLASSIC_MESSAGE_FONT} from '../shared/browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP} from '../shared/browser-game-area.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {createBrowserMenuBarSwitch} from '../shared/browser-menu-bar-gear.js';
import {familyTreeViewport,paintBrowserFamilyTree} from './browser-family-tree.js';
import {createCaseButtonZone} from './browser-case-search.js';
// Copies original WNDCLASS before native scratch expires. Window handles own
// actual contained DOM, placement and message records. Main-window chrome is
// browser-owned; client geometry uses its real caption/menu/border insets.
// With a presenter, native drawing targets an unattached backing canvas and
// the presenter shows it on the client canvas at the next animation frame.
// The Petz Profile's Family Tree window (class 4137b0, WS_OVERLAPPEDWINDOW |
// WS_HSCROLL | WS_VSCROLL, WHITE_BRUSH) is a top-level window above the profile:
// browser frame and caption (move by the caption, resize from the corner,
// minimize/maximize/close as WM_SYSCOMMAND), window scroll bars that send
// WM_HSCROLL/WM_VSCROLL (arrows, page clicks, thumb tracking, SB_ENDSCROLL) and
// ScrollWindowEx(SW_INVALIDATE), whose exposed pixels are repainted without
// WM_ERASEBKGND. BeginPaint sends WM_ERASEBKGND only while an erase is pending
// (creation and every WM_SIZE, CS_HREDRAW | CS_VREDRAW); a 0 result sets fErase.
// The whole client is repainted; GDI drawing is not clipped to the update region.
// Resize and scrollbar gestures keep one pointer owner through cancel/lost
// capture. Each window disposes these listeners and active repeat timers.
export function browserWindowPointerGesture(node,begin){
 let active=null;const view=node.ownerDocument?.defaultView;
 function finish(event){if(!active||event&&event.pointerId!==active.id)return;const a=active;active=null;for(const [name,fn]of events)node.removeEventListener(name,fn);view?.removeEventListener('blur',blur);if(node.hasPointerCapture?.(a.id))node.releasePointerCapture(a.id);a.handlers.end?.();}
 const blur=()=>finish(),move=e=>{if(active&&e.pointerId===active.id)active.handlers.move?.(e);},events=[['pointermove',move],['pointerup',finish],['pointercancel',finish],['lostpointercapture',finish]];
 const down=e=>{if(active||e.button!==0||e.isPrimary===false)return;const handlers=begin(e);if(!handlers)return;active={id:e.pointerId,handlers};node.setPointerCapture(e.pointerId);for(const [name,fn]of events)node.addEventListener(name,fn);view?.addEventListener('blur',blur);};
 node.addEventListener('pointerdown',down);return()=>{finish();node.removeEventListener('pointerdown',down);};
}

export function createBrowserApplicationWindowPlatform(memory,{container,foregroundWindowIndex,windowPlatform,messagePlatform,viewport,resolveProcedure,menuPlatform,surface,getSystemColor,clientInput,presenter=null,optionStorage=null,i18n=createBrowserI18n(),uiConfiguration={}}={}){
 const fail=detail=>{throw Error(`Browser application window adapter requires ${detail}.`);};
 if(!memory?.bytes||!container?.ownerDocument?.createElement||typeof container.appendChild!=='function'||!windowPlatform?.bindWindow||!messagePlatform?.createWindow||typeof viewport!=='function'||typeof resolveProcedure!=='function')fail('shared memory, DOM game container, window/message owners, viewport and procedure resolver');
 const policy=createUiAvailability(uiConfiguration);
 const classes=new Map(),windows=new Map(),paints=new Map();let nextAtom=1;
 const nil=x=>x===null||x===0,sync=(f,...a)=>{const r=f(...a);if(r?.then)fail('synchronous window procedure');return r;};
 function string(value){if(typeof value==='string')return value;if(nativeRuntimeMemoryFor(value)!==memory)fail('shared ANSI string');const bytes=memory.bytes(value),end=bytes.indexOf(0);if(end<0)fail('terminated ANSI string');return String.fromCharCode(...bytes.subarray(0,end));}
 function registerClassA(row){
  if(nativeRuntimeMemoryFor(row)!==memory)fail('shared40-byte WNDCLASS');const name=string(row.field24),instance=row.field10;
  if(row.field0!==11||row.field8!==0||row.fieldc!==0||(row.field1c!==16&&row.field1c!==surface?.hostServices?.getStockObject(0))||!nil(row.field20)||nil(instance))fail('original application class with no extra bytes or class menu');
  let owner=classes.get(instance);if(owner?.has(name))return 0;const procedure=sync(resolveProcedure,row.field4);if(typeof procedure!=='function')fail('resolved original WndProc');
  if(!owner){owner=new Map();classes.set(instance,owner);}const atom=nextAtom++,nameBytes=memory.registerStaticStorage(Uint8Array.from(name+'\0',c=>c.charCodeAt(0)));
  owner.set(name,{atom,name,nameBytes,instance,procedure,icon:row.field14,cursor:row.field18,background:row.field1c,style:row.field0});return atom;
 }
 function unregisterClassA(className,instance){
  const owner=classes.get(instance),name=string(className),registered=owner?.get(name);if(!registered)return false;
  if([...windows.values()].some(w=>w.registered===registered))return false;
  owner.delete(name);if(owner.size===0)classes.delete(instance);return true;
 }
 function send(hwnd,msg,wp,lp){const w=windows.get(hwnd);if(!w)fail('live destination window');if(msg===5&&w.tree)w.erase=true;if(msg===5&&w.canvas&&wp!==1){const width=lp&65535,height=(lp>>>16)&65535;if(width>0&&height>0){if(w.canvas.width!==width)w.canvas.width=width;if(w.canvas.height!==height)w.canvas.height=height;presenter?.invalidate(w.canvas);}}return sync(w.registered.procedure,hwnd,msg,wp,lp);}
 // Port addition (setting window.restore_minimized): the page has no Windows
 // taskbar, so while the main window is minimized a taskbar-style button at the
 // bottom left of the game desktop restores it as a taskbar click does
 // (ShowWindow SW_RESTORE: WM_WINDOWPOSCHANGED, WM_SIZE, then activation).
 function taskbarButton(hwnd,w){
  const minimized=windowPlatform.hostServices.isWindowVisible(hwnd)&&windowPlatform.hostServices.isIconic(hwnd);
  if(!w.taskbar){
   if(!minimized)return;const doc=container.ownerDocument;installClassicDialogStyle(doc);const b=classicPushButton(doc,'');
   Object.assign(b.style,{position:'absolute',left:'2px',bottom:'2px',width:'160px',minWidth:'0',height:'22px',textAlign:'left',overflow:'hidden',whiteSpace:'nowrap',textOverflow:'ellipsis',font:CLASSIC_MESSAGE_FONT,zIndex:'30'});
   b.dataset.nativeTaskbarButton='true';b.addEventListener('click',()=>{if(!policy.allowed('window.restore_minimized')||!windows.has(hwnd)||!windowPlatform.hostServices.isIconic(hwnd))return;windowPlatform.hostServices.showWindow(hwnd,9);if(windows.has(hwnd))windowPlatform.hostServices.bringWindowToTop(hwnd);});
   container.appendChild(b);w.taskbar=b;
  }
  w.taskbar.textContent=w.title;w.taskbar.title=w.title;policy.apply(w.taskbar,'window.restore_minimized',{hidden:!minimized});
 }
 function retire(hwnd){const w=windows.get(hwnd);if(!w)return;for(const dispose of w.pointerDisposers??[])dispose();w.taskbar?.remove();clientInput?.unbindWindow(hwnd);if(w.canvas){surface.unbindWindow(hwnd);presenter?.unbind(w.canvas);}windowPlatform.unbindWindow(hwnd);messagePlatform.destroyWindow(hwnd);w.menu?.dispose();w.element.remove();windows.delete(hwnd);}
 function attachMenuToggle(w,bar){
  // The menu toggle's page button; its picture is drawn in the Case's picture (browser-case-search.js createBrowserCaseMenuToggle).
  const button=createCaseButtonZone(container.ownerDocument);
  button.dataset.petzMenuToggle='true';
  Object.assign(button.style,{left:'0',top:'0'});
  bar.id='petz-main-menubar';
  button.setAttribute('aria-controls',bar.id);
  // The bar's switch is both games' (shared/browser-menu-bar-gear.js); it keeps the room preference in the options storage.
  const menuBar=createBrowserMenuBarSwitch(bar,{storage:optionStorage,close:()=>w.menu.close?.(),shown:next=>{
   // Desktop overlays its menu. Only a room preference changes the page crop.
   if(!w.windowedInsets)bar.dataset.roomMenuHidden=String(!next);
   const label=i18n.t(next?'menuBar.hide':'menuBar.show');
   button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-expanded',String(next));
  }});
  // In Desktop the gear shows or hides the bar for that visit only.
  w.toggleMenu=()=>menuBar.toggle(!w.windowedInsets);
  button.addEventListener('click',w.toggleMenu);
  // Let the browser show keyboard focus without drawing a ring on pointer clicks.
  button.style.outline='';button.style.outlineOffset='-3px';
  button.addEventListener('contextmenu',event=>{event.preventDefault();event.stopPropagation();});
  w.caseMenuButton=button;
  w.resetMenu=desktop=>menuBar.show(desktop?false:menuBar.kept);
  w.resetMenu(false);
 }
 function destroyWindow(hwnd){const w=windows.get(hwnd);if(!w||w.destroying)return false;if([...paints.values()].some(p=>p.hwnd===hwnd))fail('destruction after paint ends');w.destroying=true;send(hwnd,2,0,0);if(windows.has(hwnd))send(hwnd,0x82,0,0);retire(hwnd);return true;}
 function createWindowExA(exStyle,className,title,style,x,y,width,height,parent,menu,instance,param){
  const name=string(className),registered=classes.get(instance)?.get(name);if(!registered)return null;const main=(style>>>0)===0x02cf0000,tree=(style>>>0)===0xff0000;
  if(exStyle!==0||(!main&&!tree&&(style>>>0)!==0x80000000)||!nil(parent)||(!main&&!nil(menu))||![x,y,width,height].every(Number.isInteger)||width<=0||height<=0)fail('original hidden popup or main window creation');if(main&&(!menuPlatform?.attachMenu||nil(menu)))fail('actual imported main menu owner');
  title=string(title);const element=container.ownerDocument.createElement('div');element.setAttribute('aria-hidden','true');element.dataset.nativeWindowClass=name;
  let hwnd;hwnd=messagePlatform.createWindow(event=>send(hwnd,event.message,event.wParam,event.lParam));
  const w={registered,element,destroying:false,title,userData:0,main,tree,erase:tree,client:element,insets:main?{left:2,top:48,right:2,bottom:2}:tree?{left:5,top:24,right:5,bottom:36}:{left:0,top:0,right:0,bottom:0}};windows.set(hwnd,w);container.appendChild(element);
  if(tree)treeFrame(hwnd,w);
  // The main window's caption strip is empty: the page does not show it (browser-game-area.js), so it has no title and no
  // Minimize, Maximize or Close box. Its 24 pixels stay, so the menu bar and the client sit where the window's insets put them.
  if(main){element.dataset.petzMainWindow='true';const doc=container.ownerDocument,titlebar=doc.createElement('div'),bar=doc.createElement('div'),client=doc.createElement('div');Object.assign(element.style,{boxSizing:'border-box',border:'2px solid ButtonShadow',background:'ButtonFace',overflow:'hidden'});titlebar.dataset.desktopCaption='';bar.dataset.desktopMenu='';client.dataset.desktopClient='';titlebar.style.height='24px';element.appendChild(titlebar);
   element.appendChild(bar);w.menu=menuPlatform.attachMenu(menu,bar,hwnd,{main:true});Object.assign(client.style,{position:'absolute',left:'0px',right:'0px',top:'46px',bottom:'0px',overflow:'hidden'});element.appendChild(client);w.client=client;
   attachMenuToggle(w,bar);
  }
  const maximizeRectangle=main?v=>{const raw=memory.registerStackStorage(new Uint8Array(40)),d=new DataView(raw.buffer,raw.byteOffset,40);for(const [offset,value]of[[8,v.right-v.left],[12,v.bottom-v.top],[16,v.left],[20,v.top],[32,v.right-v.left],[36,v.bottom-v.top]])d.setInt32(offset,value,true);try{send(hwnd,36,0,raw);const left=d.getInt32(16,true),top=d.getInt32(20,true),result={left,top,right:left+d.getInt32(8,true),bottom:top+d.getInt32(12,true)};memory.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}}:undefined;
  windowPlatform.bindWindow(hwnd,{maximizeRectangle,resized:(kind,width,height)=>send(hwnd,5,kind,((height&65535)<<16)|(width&65535)),positionChanged:pos=>{if(main)taskbarButton(hwnd,w);/*WINDOWPOS: hwnd and hwndInsertAfter stay 0 (no reader)*/const raw=memory.registerStackStorage(new Uint8Array(28)),d=new DataView(raw.buffer,raw.byteOffset,28);[[8,pos.x],[12,pos.y],[16,pos.cx],[20,pos.cy],[24,pos.flags]].forEach(([at,n])=>d.setInt32(at,n,true));try{send(hwnd,0x47,0,raw);memory.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}},element,rect:{left:x,top:y,right:x+width,bottom:y+height},viewport,repaint:()=>{if(!w.tree||windowPlatform.hostServices.isWindowVisible(hwnd))send(hwnd,15,0,0);},visible:false,clientInsets:()=>w.insets,shownTop:tree?BROWSER_GAME_TOP:undefined});
  if(surface){if(typeof surface.bindWindow!=='function'||typeof surface.unbindWindow!=='function')fail('owned window surface');const visible=container.ownerDocument.createElement('canvas'),canvas=presenter?container.ownerDocument.createElement('canvas'):visible;canvas.width=Math.max(1,width-w.insets.left-w.insets.right);canvas.height=Math.max(1,height-w.insets.top-w.insets.bottom);Object.assign(visible.style,{display:'block',width:'100%',height:'100%',cursor:'inherit'});w.client.appendChild(visible);surface.bindWindow(hwnd,canvas);w.canvas=canvas;presenter?.bind(canvas,visible);}
  if(main)clientInput?.bindWindow(hwnd,{client:w.client,classStyle:registered.style,menuButton:w.caseMenuButton,toggleMenu:w.toggleMenu});
  const raw=memory.registerStackStorage(new Uint8Array(64+title.length+1)),d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),text=memory.bytes(raw,64,title.length+1);text.set(Uint8Array.from(title,c=>c.charCodeAt(0)));
  for(const [at,p]of [[0,param],[4,instance],[8,menu],[12,parent],[36,text],[40,registered.nameBytes]])memory.writePointer(raw,at,p);
  for(const [at,n]of [[16,height],[20,width],[24,y],[28,x],[32,style],[44,exStyle],[48,x],[52,y],[56,x+width],[60,y+height]])d.setInt32(at,n,true);
  function complete(result){memory.releaseStackStorage(raw);return result;}
  try{
   if(main){const limits=memory.registerStackStorage(new Uint8Array(40)),view=new DataView(limits.buffer,limits.byteOffset,40),v=viewport();view.setInt32(8,v.right-v.left,true);view.setInt32(12,v.bottom-v.top,true);view.setInt32(32,v.right-v.left,true);view.setInt32(36,v.bottom-v.top,true);try{send(hwnd,36,0,limits);memory.releaseStackStorage(limits);}catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(limits);throw error;}if(!windows.has(hwnd))return complete(null);}
   if(!send(hwnd,0x81,0,raw)){if(windows.has(hwnd)){send(hwnd,0x82,0,0);retire(hwnd);}return complete(null);}
   if(!windows.has(hwnd))return complete(null);send(hwnd,0x83,0,memory.bytes(raw,48,16));if(!windows.has(hwnd))return complete(null);
   if(send(hwnd,1,0,raw)===-1){destroyWindow(hwnd);return complete(null);}if(!windows.has(hwnd))return complete(null);
   const clientWidth=(width-w.insets.left-w.insets.right)|0,clientHeight=(height-w.insets.top-w.insets.bottom)|0;send(hwnd,5,0,((clientHeight&65535)<<16)|(clientWidth&65535));if(!windows.has(hwnd))return complete(null);send(hwnd,3,0,(((y+w.insets.top)&65535)<<16)|((x+w.insets.left)&65535));return complete(windows.has(hwnd)?hwnd:null);
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}
 }
 // The tree shares the profile's caption, sunken client edge, controls and size grip.
 function treeFrame(hwnd,w){
  const doc=container.ownerDocument,view=doc.defaultView,box=(parent,css,tag='div')=>{const n=doc.createElement(tag);Object.assign(n.style,{position:'absolute',boxSizing:'border-box',...css});parent.appendChild(n);return n;};
  installClassicDialogStyle(doc);
  w.element.className='nd-window nd-frame3';Object.assign(w.element.style,{font:CLASSIC_MESSAGE_FONT,zIndex:'100'});
  w.element.setAttribute('role','group');w.element.setAttribute('aria-label',w.title);
  const caption=box(w.element,{left:'3px',top:'3px',right:'3px',paddingRight:'55px',userSelect:'none',touchAction:'none'});
  caption.className='nd-caption';
  const label=doc.createElement('span');label.textContent=w.title;caption.appendChild(label);w.caption=label;
  const redraw=()=>{windowPlatform.invalidate(hwnd);windowPlatform.hostServices.updateWindow(hwnd);};
  const close=()=>send(hwnd,0x112,0xf060,0);
  function command(name,right,click){
   const b=box(caption,{right:right+'px',top:'2px',width:'16px',height:'14px',padding:0},'button');
   b.className=name==='Close'?'nd-close':'nd-push';b.type='button';b.tabIndex=-1;b.setAttribute('aria-label',name);b.title=name;
   b.addEventListener('pointerdown',e=>e.stopPropagation());b.addEventListener('click',click);
   return b;
  }
  const minimize=command('Minimize',36,()=>send(hwnd,0x112,0xf020,0));
  box(minimize,{left:'4px',bottom:'4px',width:'6px',height:'2px',background:'#000'});
  const maximize=command('Maximize',20,()=>{
   const zoom=windowPlatform.hostServices.isZoomed(hwnd);
   send(hwnd,0x112,zoom?0xf120:0xf030,0);redraw();
   maximize.title=zoom?'Maximize':'Restore';maximize.setAttribute('aria-label',maximize.title);
  });
  box(maximize,{left:'3px',top:'3px',width:'9px',height:'8px',border:'1px solid #000',borderTopWidth:'2px'});
  command('Close',2,close);
  box(w.element,{left:'3px',right:'3px',top:'22px',bottom:'34px'}).className='nd-sunken';
  w.client=box(w.element,{left:'5px',top:'24px',right:'5px',bottom:'36px',overflow:'hidden',background:'#fff',touchAction:'none'});
  w.generationLabel=box(w.element,{left:'10px',bottom:'11px'});
  function action(name,right,click){
   const b=classicPushButton(doc,name);Object.assign(b.style,{position:'absolute',right:right+'px',bottom:'7px'});
   b.addEventListener('click',click);w.element.appendChild(b);return b;
  }
  w.fitButton=action('Fit Tree',93,()=>{w.fit=!w.fit;redraw();});
  action('Close',12,close);
  // Dragging the caption moves the window inside the game area (WM_MOVING, WM_MOVE: browser-caption-drag.js); dragging the grip resizes it (WM_SIZE, then an erased paint).
  const windowRect=()=>{const raw=memory.registerStackStorage(new Uint8Array(16));try{windowPlatform.hostServices.getWindowRect(hwnd,raw);const d=new DataView(raw.buffer,raw.byteOffset,16);return{left:d.getInt32(0,true),top:d.getInt32(4,true),right:d.getInt32(8,true),bottom:d.getInt32(12,true)};}finally{memory.releaseStackStorage(raw);}};
  const scale=()=>{const r=w.element.getBoundingClientRect(),n=windowRect();return r.width?(n.right-n.left)/r.width:1;};
  const fixed=()=>windowPlatform.hostServices.isIconic(hwnd)||windowPlatform.hostServices.isZoomed(hwnd);
  w.pointerDisposers=[];const gesture=(node,begin)=>w.pointerDisposers.push(browserWindowPointerGesture(node,begin));
  function drag(handle,apply){gesture(handle,e=>{if(!windows.has(hwnd)||fixed())return;e.preventDefault();const s=scale(),start={x:e.clientX,y:e.clientY},r=windowRect();
   return{move:m=>{if(windows.has(hwnd)&&!fixed())apply(r,Math.round((m.clientX-start.x)*s),Math.round((m.clientY-start.y)*s));}};});}
  let from=null;browserCaptionDrag(caption,{area:()=>container,parts:()=>[w.element],allowed:()=>windows.has(hwnd)&&!fixed(),begin:()=>{from=windowRect();},move:(dx,dy)=>{if(windows.has(hwnd)&&!fixed())moveBrowserNativeWindow(memory,windowPlatform.hostServices,hwnd,(m,wp,lp)=>send(hwnd,m,wp,lp),{left:from.left+dx,top:from.top+dy,right:from.right+dx,bottom:from.bottom+dy});}});
  // Panning and the overview use the same scroll positions as the window controls.
  const petAt=(x,y)=>w.treeLabels.find(node=>Math.abs(x-node.x)<=80&&Math.abs(y-node.y)<=Math.min(84*2**node.depth,84*w.treeView.scale/w.treeView.step));
  w.client.addEventListener('pointermove',e=>{
   if(!w.treeView||e.buttons)return;
   const {left,top,scale,step}=w.treeView;
   const x=(e.offsetX-left)/scale,y=(e.offsetY-top)/step;
   const hit=petAt(x,y);
   if(hit!==w.hover){w.hover=hit;w.client.title=hit?hit.fields.join('\n'):'';}
  });
  const panTo=(x,y)=>[x,y].forEach((value,bar)=>{
   const state=w.bars[bar];
   if(!state.disabled)send(hwnd,bar?0x115:0x114,Math.round(Math.min(state.max,Math.max(0,value)))<<16|4,0);
  });
  gesture(w.client,e=>{
   const [horizontal,vertical]=w.bars;
   if(!w.treeView||horizontal.disabled&&vertical.disabled)return;
   e.preventDefault();
   if(w.fit){
    const rect=w.client.getBoundingClientRect(),{left,top,scale:zoom,step}=w.treeView,s=scale();
    const x=((e.clientX-rect.left)*s-left)/zoom,y=((e.clientY-rect.top)*s-top)/step;
    const hit=petAt(x,y);
    w.fit=false;
    panTo((hit?.x??x)-w.canvas.width/2,(hit?.y??y)-w.canvas.height/2);
    redraw();return;
   }
   const x=horizontal.pos,y=vertical.pos,s=scale();
   w.client.style.cursor='grabbing';
   return{move:m=>panTo(x+(e.clientX-m.clientX)*s,y+(e.clientY-m.clientY)*s),end:()=>{w.client.style.cursor='grab';}};
  });
  w.client.addEventListener('wheel',e=>{
   if(w.fit||e.ctrlKey)return;
   const [x,y]=w.bars,unit=e.deltaMode===1?16:1;
   if(x.disabled&&y.disabled)return;
   e.preventDefault();
   const across=e.shiftKey||y.disabled;
   panTo(x.pos+(e.deltaX+(across?e.deltaY:0))*unit,y.pos+(across?0:e.deltaY)*unit);
  },{passive:false});
  const grip=box(w.element,{display:'block'});grip.className='nd-grip';
  drag(grip,(r,dx,dy)=>{const width=Math.max(310,r.right-r.left+dx),height=Math.max(170,r.bottom-r.top+dy);windowPlatform.hostServices.setWindowPos(hwnd,0,0,0,width,height,0x16);
   send(hwnd,5,0,(((height-w.insets.top-w.insets.bottom)&65535)<<16)|((width-w.insets.left-w.insets.right)&65535));windowPlatform.invalidate(hwnd);windowPlatform.hostServices.updateWindow(hwnd);});
  w.bars=[0,1].map(bar=>{
   const node=box(w.element,bar?{right:'5px',top:'24px',width:'16px',bottom:'52px'}:{left:'5px',bottom:'36px',height:'16px',right:'21px'}),state={min:0,max:100,page:0,pos:0,offset:0,node};
   node.className='nd-scrollbar';node.setAttribute('role','scrollbar');node.setAttribute('aria-orientation',bar?'vertical':'horizontal');node.dataset.nativeScrollbar=bar?'vertical':'horizontal';
   const arrow=(face,code,css)=>{
    const b=box(node,{...css,width:'16px',height:'16px',padding:0,border:0,borderRadius:0},'button');
    b.type='button';b.tabIndex=-1;b.className='nd-sb-'+face;b.setAttribute('aria-label','Scroll '+face);b.dataset.nativeScrollCode=String(code);return b;
   };
   state.less=arrow(bar?'up':'left',0,{left:'0',top:'0'});state.more=arrow(bar?'down':'right',1,bar?{left:'0',bottom:'0'}:{right:'0',top:'0'});
   state.thumb=box(node,{[bar?'left':'top']:'0',[bar?'width':'height']:'16px'});state.thumb.className='nd-sb-thumb';state.thumb.dataset.nativeScrollThumb='true';
   const message=bar?0x115:0x114,fire=(code,pos=0)=>{if(windows.has(hwnd)&&!w.destroying)send(hwnd,message,((pos&65535)<<16)|(code&65535),0);};
   // An arrow repeats while held (after 400 ms, every 50 ms); every action ends with SB_ENDSCROLL.
   for(const b of [state.less,state.more]){b.style.touchAction='none';const code=Number(b.dataset.nativeScrollCode);gesture(b,e=>{if(state.disabled)return;e.preventDefault();fire(code);let timer=view.setTimeout(function repeat(){fire(code);timer=view.setTimeout(repeat,50);},400);return{end:()=>{view.clearTimeout(timer);fire(8);}};});}
   node.addEventListener('pointerdown',e=>{if(e.button!==0||e.isPrimary===false||state.disabled||e.target!==node)return;e.preventDefault();const t=state.thumb.getBoundingClientRect();fire((bar?e.clientY<t.top:e.clientX<t.left)?2:3);fire(8);});
   state.thumb.style.touchAction='none';gesture(state.thumb,e=>{if(state.disabled)return;e.preventDefault();e.stopPropagation();const s=scale(),start=bar?e.clientY:e.clientX,from=state.offset;let pos=state.pos;
    return{move:m=>{const g=geometry(state,bar,hwnd),at=Math.min(g.room,Math.max(0,from+Math.round(((bar?m.clientY:m.clientX)-start)*s)));pos=g.room?state.min+Math.round(at*(g.range-state.page)/g.room):state.min;fire(5,pos);},end:()=>{fire(4,pos);fire(8);}};});
   return state;
  });
 }
 function presentFamilyTree(hwnd,tree){
  const w=windows.get(hwnd),[x,y]=w.bars,overflow=!x.disabled||!y.disabled;
  if(w.fit===undefined||!overflow)w.fit=overflow;
  w.treeView=familyTreeViewport(tree,w.canvas.width,w.canvas.height,x.pos,y.pos,w.fit);
  paintBrowserFamilyTree(w.canvas,tree,w.treeView,handle=>surface.bitmapRgba(handle));
  presenter?.invalidate(w.canvas);
  if(w.generations!==tree.generations){
   w.generations=tree.generations;
   w.treeLabels=tree.cards.map(({x,y,fields,depth})=>({x,y,fields,depth}));
   w.generationLabel.textContent=tree.generations+' Generations';
   w.client.setAttribute('role','img');
   w.client.setAttribute('aria-label',tree.cards.map(n=>n.fields.join(', ')).join('. '));
  }
  const mode=[overflow,w.fit,x.disabled,y.disabled].join();
  if(w.treeMode===mode)return;
  w.treeMode=mode;
  w.fitButton.style.display=overflow?'':'none';
  w.fitButton.textContent=w.fit?'Actual Size':'Fit Tree';
  for(const bar of w.bars)bar.node.style.display=w.fit||bar.disabled?'none':'';
  w.client.style.cursor=w.fit?'zoom-in':overflow?'grab':'default';
 }
 // Thumb length and travel: the track between the two 16-pixel arrows, the thumb at least 8 pixels long.
 function geometry(state,bar,hwnd){const c={};windowPlatform.hostServices.getClientRect(hwnd,c);const track=Math.max(0,(bar?c.bottom:c.right)-32),range=state.max-state.min+1,length=range>state.page&&state.page>0?Math.max(8,Math.trunc(track*state.page/range)):track,room=Math.max(0,track-length);return{track,range,length,room};}
 function renderBar(hwnd,bar){
  const w=windows.get(hwnd),state=w.bars[bar],g=geometry(state,bar,hwnd);state.disabled=g.range<=state.page||state.max<=state.min;
  state.offset=state.disabled||g.range-state.page<=0?0:Math.trunc(g.room*(state.pos-state.min)/(g.range-state.page));
  Object.assign(state.thumb.style,{display:state.disabled?'none':'',[bar?'top':'left']:`${16+state.offset}px`,[bar?'height':'width']:`${g.length}px`});
  for(const b of [state.less,state.more])b.disabled=state.disabled;
  state.node.setAttribute('aria-valuemin',String(state.min));state.node.setAttribute('aria-valuemax',String(state.max));state.node.setAttribute('aria-valuenow',String(state.pos));state.node.setAttribute('aria-disabled',String(state.disabled));
 }
 // SetScrollInfo/SetScrollPos on SB_HORZ (0) or SB_VERT (1): the page fits the range and the position the last page.
 function scrollBar(hwnd,bar){const w=windows.get(hwnd);if(!w?.tree||(bar!==0&&bar!==1))fail('the Family Tree window scroll bars');return w.bars[bar];}
 function clampScroll(state){state.page=Math.max(0,Math.min(state.page,state.max-state.min+1));state.pos=Math.max(state.min,Math.min(state.pos,state.max-Math.max(state.page-1,0)));}
 function setScrollInfo(hwnd,bar,raw,redraw){
  const state=scrollBar(hwnd,bar),b=memory.bytes(raw,0,0x1c),d=new DataView(b.buffer,b.byteOffset,0x1c),mask=d.getUint32(4,true);if(d.getUint32(0,true)!==0x1c||(mask&~0x1f))fail('SCROLLINFO with SIF_ALL and SIF_DISABLENOSCROLL bits');
  if(mask&1){state.min=d.getInt32(8,true);state.max=d.getInt32(12,true);}if(mask&2)state.page=d.getUint32(16,true);if(mask&4)state.pos=d.getInt32(20,true);clampScroll(state);if(redraw)renderBar(hwnd,bar);return state.pos;
 }
 function setScrollPos(hwnd,bar,pos,redraw){const state=scrollBar(hwnd,bar),old=state.pos;state.pos=pos|0;clampScroll(state);if(redraw)renderBar(hwnd,bar);return old;}
 // ScrollWindowEx(hwnd, dx, dy, NULL, clip, NULL, NULL, SW_INVALIDATE): the client pixels inside clip move by
 // (dx, dy); the uncovered pixels keep their old contents until the queued WM_PAINT, which does not erase.
 function scrollWindowEx(hwnd,dx,dy,scroll,clip,region,update,flags){
  const w=windows.get(hwnd);if(!w?.tree||!w.canvas||!nil(scroll)||!nil(region)||!nil(update)||flags!==2||!Number.isInteger(dx)||!Number.isInteger(dy))fail('Family Tree ScrollWindowEx with a clip rectangle and SW_INVALIDATE');
  const b=memory.bytes(clip,0,16),d=new DataView(b.buffer,b.byteOffset,16),left=Math.max(0,d.getInt32(0,true)),top=Math.max(0,d.getInt32(4,true)),right=Math.min(w.canvas.width,d.getInt32(8,true)),bottom=Math.min(w.canvas.height,d.getInt32(12,true));
  const width=right-left-Math.abs(dx),height=bottom-top-Math.abs(dy);
  if(!w.treeView&&width>0&&height>0){
   const x=left+Math.max(0,-dx),y=top+Math.max(0,-dy),context=w.canvas.getContext('2d');
   const image=context.getImageData(x,y,width,height);
   context.putImageData(image,x+dx,y+dy);presenter?.invalidate(w.canvas);
  }
  windowPlatform.invalidate(hwnd);if(!w.paintQueued){w.paintQueued=true;container.ownerDocument.defaultView.setTimeout(()=>{w.paintQueued=false;if(windows.has(hwnd))windowPlatform.hostServices.updateWindow(hwnd);},0);}
  return 2; //SIMPLEREGION
 }
 // Modeless dialogs share placement ownership with application windows.
 // Its live-handle and visibility checks also apply to foreground activation.
 function getForegroundWindow(){
  if(foregroundWindowIndex){
   const entries=[...windows];
   const index=foregroundWindowIndex(entries.map(([,w])=>w.element));
   return index<0?null:entries[index][0];
  }
  const active=container.ownerDocument.activeElement;
  for(const [hwnd,w]of windows)if(w.element===active||w.element.contains?.(active))return hwnd;
  return null;
 }
 function setForegroundWindow(hwnd){return windowPlatform.hostServices.bringWindowToTop(hwnd);}
 function defWindowProcA(hwnd,message,wParam,lParam){
  const w=windows.get(hwnd);if(!w)fail('live default-procedure owner');if(message===0x81)return 1;
  if(message===0x83){if(wParam!==0)fail('initial NCCALCSIZE RECT');const b=memory.bytes(lParam,0,16),d=new DataView(b.buffer,b.byteOffset,16);for(const [i,amount]of [[0,w.insets.left],[1,w.insets.top],[2,-w.insets.right],[3,-w.insets.bottom]])d.setInt32(i*4,d.getInt32(i*4,true)+amount,true);return 0;}
  if(message===20){if(!w.canvas||w.registered.background!==16||typeof getSystemColor!=='function')fail('class system background and window surface');const raw=memory.registerStackStorage(new Uint8Array(16));windowPlatform.hostServices.getClientRect(hwnd,raw);const brush=surface.hostServices.createSolidBrush(getSystemColor(15));try{surface.hostServices.fillRect(wParam,raw,brush);}finally{surface.hostServices.deleteObject(brush);memory.releaseStackStorage(raw);}return 1;}
  if(message===12){w.title=string(lParam);if(w.caption)w.caption.textContent=w.title;w.element.setAttribute('aria-label',w.title);return 1;}
  if(message===0x112){const command=wParam&0xfff0;if(command===0xf060){send(hwnd,16,0,0);return 0;}if(![0xf020,0xf030,0xf120].includes(command))fail('implemented system command');const show=command===0xf020?2:command===0xf030?3:9;windowPlatform.hostServices.showWindow(hwnd,show);return 0;}
  // WM_INITMENUPOPUP notification is already handled by native4045c0.
  // WM_SYSKEYDOWN/UP (Alt, F10): Windows' keyboard menu mode and Alt+F4 close
  // are not modeled; the page menu bar owns menus. WM_MOUSEWHEEL goes to a
  // parent window; these top-level windows have none. WM_MOVING keeps the
  // proposed rectangle (the move loop does not read its result).
  // WM_WINDOWPOSCHANGED: DefWindowProc's WM_MOVE/WM_SIZE are sent by this adapter itself.
  // WM_MBUTTONDOWN/UP/DBLCLK are emitted by client input but have no game action.
  // The original application passes them to DefWindowProc; leave held buttons alone.
  if([1,2,3,5,0x47,0x82,0x104,0x105,0x117,0x200,0x207,0x208,0x209,0x20a,0x215,0x216].includes(message))return 0;fail(`recovered default handling for message ${message}`);
 }
 function beginPaint(hwnd,raw){
  const w=windows.get(hwnd);if(!w?.canvas||!surface?.hostServices?.getDC||nativeRuntimeMemoryFor(raw)!==memory||memory.bytes(raw).length<64||paints.has(memory.token(raw)))fail('live window surface and distinct shared PAINTSTRUCT');
  const dc=surface.hostServices.getDC(hwnd);memory.bytes(raw,0,64).fill(0);memory.writePointer(raw,0,dc);windowPlatform.hostServices.getClientRect(hwnd,memory.bytes(raw,8,16));paints.set(memory.token(raw),{hwnd,dc});
  if(!w.tree)send(hwnd,20,dc,0);else if(w.erase){w.erase=false;if(send(hwnd,20,dc,0)===0)new DataView(memory.bytes(raw,4,4).buffer,memory.bytes(raw,4,4).byteOffset,4).setInt32(0,1,true);} //fErase
  return dc;
 }
 function endPaint(hwnd,raw){const paint=paints.get(memory.token(raw));if(!paint||paint.hwnd!==hwnd)fail('matching paint owner');surface.hostServices.releaseDC(hwnd,paint.dc);paints.delete(memory.token(raw));return true;}
 function systemParametersInfoA(action,parameter,output,flags){if(action!==48||parameter!==0||flags!==0)fail('SPI_GETWORKAREA');const owner=nativeRuntimeMemoryFor(output);if(owner&&owner!==memory)fail('shared RECT owner');const r=sync(viewport),b=owner?memory.bytes(output,0,16):output;if(!(b instanceof Uint8Array)||b.length<16)fail('bounded RECT output');const values=['left','top','right','bottom'].map(key=>r[key]);if(values.some(n=>!Number.isInteger(n)||n<-2147483648||n>2147483647)||values[2]<=values[0]||values[3]<=values[1])fail('positive signed work area');const d=new DataView(b.buffer,b.byteOffset,16);values.forEach((value,i)=>d.setInt32(i*4,value,true));return true;}
 function setDesktopBounds(hwnd,bounds){
  const w=windows.get(hwnd);
  if(!w?.main)fail('the main game window for Desktop mode');
  if(bounds){
   w.windowedInsets??=w.insets;
   w.insets={left:0,top:0,right:0,bottom:0};
  }else{
   if(!w.windowedInsets)return;
   w.insets=w.windowedInsets;w.windowedInsets=null;
  }
  w.resetMenu(Boolean(bounds));
  windowPlatform.setDesktopBounds(hwnd,bounds);
 }
 function setWindowLongA(hwnd,index,value){const w=windows.get(hwnd);if(!w)return 0;if(index!==-21||!Number.isInteger(value))fail('GWL_USERDATA DWORD');const old=w.userData;w.userData=value|0;return old;}
 function setWindowTextA(hwnd,text){if(!windows.has(hwnd))return false;return Boolean(send(hwnd,12,0,text));}
 function getSystemMetrics(index){const value={4:24,15:22,32:2,33:2}[index];if(value===undefined)fail('implemented contained-window metric');return value;}
 return{setDesktopBounds,setWideRoom(hwnd,active){
  const {insets}=windows.get(hwnd);
  windowPlatform.setDesktopBounds(hwnd,active?{left:0,top:0,right:WIDE_ROOM_WIDTH+insets.left+insets.right,bottom:WIDE_ROOM_HEIGHT+insets.top+insets.bottom}:null);
 },caseMenuButton:hwnd=>windows.get(hwnd)?.caseMenuButton,hostServices:{presentFamilyTree,beginPaint,endPaint,getSystemMetrics,registerClassA,unregisterClassA,createWindowExA,destroyWindow,defWindowProcA,setWindowLongA,setWindowTextA,systemParametersInfoA,setScrollInfo,setScrollPos,scrollWindowEx,setForegroundWindow,getForegroundWindow,isWindow:hwnd=>windows.has(hwnd)},sendMessage:send,windowElement:hwnd=>windows.get(hwnd)?.element??null,clientElement:hwnd=>windows.get(hwnd)?.client??null,canvas:hwnd=>windows.get(hwnd)?.canvas??null,diagnostics:()=>({classes:[...classes.values()].reduce((n,v)=>n+v.size,0),windows:windows.size})};
}
