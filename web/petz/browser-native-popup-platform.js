// Browser presentation boundary for WinMenu407cc0/407ee0 and TrackPopupMenu.
// Native builds the rows and chooses the slot; this adapter replaces
// HWND/GDI/hooks with DOM. Custom selection sends the original WM_COMMAND and
// cancellation sends861/84a50000. It does not implement the custom menu's
// window, timer scrolling or hook ABI; its row layout is drawn by the look module.
// TrackPopupMenu (405b70's standard path, used by Go To) presents the menu
// without blocking its caller. In Windows the call is modal, but its menu loop
// keeps dispatching WM_TIMER to the window, and Shell +554 (set by 405b70) holds
// the world update until WinMenu406920 receives the closing WM_MENUSELECT.
// The rows are owner-drawn in the original (area icons, pet pictures);
// browser-native-popup-look.js draws them with the original metrics. Opening a popup or submenu sends WM_INITMENUPOPUP; each
// highlighted row sends WM_MENUSELECT; closing sends WM_MENUSELECT(0xffff0000,NULL); a chosen row is posted as WM_COMMAND.
// Escape closes only the menu: it does not reach an owner dialog as Cancel.
// The cancel listeners are on the document before the panel is inserted: the worker
// page can dispatch a key while the worker is still laying out the hidden panel, and
// Windows' menu loop also reads an Escape queued before the menu appeared.
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-trackpopupmenu
// Port addition: deployment restrictions (PETZ_UI_HIDDEN / PETZ_UI_DISABLED) reach
// the Go To rows (WinMenu 658868 +5c and its Custom Scenes submenu) as
// goto.<label> or command.<id>. A hidden row is only left out of the DOM: the
// native menu, its rows and every command ID are unchanged. One separator goes
// with each group that hiding empties, so no separator is orphaned, and with
// nothing hidden every original separator stays (Go To draws a run of them as one).
import {createUiAvailability,menuControlKey} from '../shared/ui-availability.js';
import {adoptionMenuRows} from './native-adoption-pet-menu.js';
import {createBrowserNativePopupLook} from './browser-native-popup-look.js';
import {NATIVE_TOY_COLOR_COUNT,currentToyPaintRgb,customToyPaint,toyPaintPreview} from './native-toy-color-menu.js';
import {openToyPaintColorPicker} from './browser-case-text-color-picker.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
// WinMenu::EndMenu 407ee0 ends with SendMessageA(owner,WM_COMMAND row) or (861,
// 84a50000) and returns, so nothing follows it: sendFinalMessage (default
// sendMessage) may let a dialog owner finish that message after a modal step.
export function createBrowserNativePopupPlatform(world,{resources,container,uiConfiguration={},i18n=createBrowserI18n(),sendMessage,sendFinalMessage=sendMessage,readBitmap=null,readPetPortraitCoverage=()=>null,menuWindow=null,observePress=null}={}){
 if(!resources?.menuItems||!container?.ownerDocument||typeof sendMessage!=='function')throw Error('Browser native popup requires owned menus, container, and synchronous window dispatch.');
 const doc=container.ownerDocument,policy=createUiAvailability(uiConfiguration);let active=null;
 // WinMenu 658868 +14 holds bitmap 507 (the runaway stamp) loaded by its constructor 406740.
 // A TrackPopupMenu highlight change sends WM_MENUSELECT(MAKEWPARAM(id, or the position of a submenu row, MF_HILITE |
 // MF_MOUSESELECT for the pointer | the row's MF_GRAYED/MF_DISABLED/MF_CHECKED, MF_BITMAP, MF_OWNERDRAW, MF_POPUP), the
 // menu holding the row), as the Windows menu loop does (the Editor's 16c5f opens its sliders from it).
 // https://learn.microsoft.com/en-us/windows/win32/menurc/wm-menuselect
 const highlighted=(element,index,mouse)=>{const entry=active;
  if(!entry||entry.closing||entry.checks)return;
  if(!entry.track){if(mouse)entry.openChoices(element,index);return;}
  const r=look.state(element)?.rows[index],m=r&&r.kind!=='separator'?entry.meta.get(r.el):null;if(!m||m.row.customPaint)return;
  const flags=0x80|(mouse?0x8000:0)|(m.row.state&0xb)|(m.row.type&0x104)|(m.row.children?0x10:0);send(entry.hwnd,0x11f,((flags&0xffff)<<16)|((m.row.children?m.index:m.row.id)&0xffff),entry.handles.get(element));};
 const look=createBrowserNativePopupLook({doc,readBitmap,readPetPortraitCoverage,pendingPetPortraitCoverage:world.pendingPetPortraitCoverage,runawayBitmap:()=>world.global658868?.field14??null,selected:highlighted});
 // The open TrackPopupMenu windows (#32768: no text, no parent, the game's thread), innermost first as their Z order
 // is; menuWindow.bind(rect) gives each a window handle while EnumWindows looks at it.
 function menuWindows(){const entry=active;if(!entry?.track||entry.checks||entry.closing||entry.picker||!menuWindow)return[];releaseMenuWindows(entry);const panels=[];for(let level=entry.panel;level;level=look.state(level)?.sub)panels.unshift(level);
  entry.windows=panels.map(p=>{const s=look.state(p);return menuWindow.bind({left:s.x,top:s.y,right:s.x+p.offsetWidth,bottom:s.y+p.offsetHeight});});return entry.windows.slice();}
 function releaseMenuWindows(entry){for(const hwnd of entry.windows??[])menuWindow.unbind(hwnd);entry.windows=[];}
 const isMenuWindow=hwnd=>Boolean(active?.windows?.includes(hwnd));
 const send=(...args)=>{const result=sendMessage(...args);if(result?.then)throw Error('Browser native popup requires synchronous window dispatch.');return result;};
 const sendFinal=(...args)=>{const result=sendFinalMessage(...args);if(result?.then)throw Error('Browser native popup requires synchronous window dispatch.');return result;};
 const label=text=>text.replace(/&&/g,'\0').replace(/&/g,'').replace(/\0/g,'&');
 // A menu takes every key while it is up, so none reaches a game window. A key the
 // menu does not use keeps only a browser action (a Ctrl or Meta shortcut, a function key).
 const unused=(e,name)=>{if(!e.ctrlKey&&!e.metaKey&&!/^F\d{1,2}$/.test(name))e.preventDefault();};
 // Windows leaves the focus with the owner and routes keys to the menu; the page
 // gives the panel the focus instead, so no game window's input reads a key meanwhile.
 function hold(panel){panel.tabIndex=-1;panel.focus({preventScroll:true});}
 // The access key: the character after the first single & (&& is a literal &).
 function mnemonic(text){for(let i=0;i<text.length-1;i++)if(text[i]==='&'){if(text[i+1]!=='&')return text[i+1].toUpperCase();i++;}return null;}
 function paintRows(rows){
  if(!rows.every(row=>Number.isInteger(row.paintColor)))return rows;
  return [...rows,{text:i18n.t('toyPaint.custom'),type:0,state:0,customPaint:true,target:world.getShlGlobals().field510}];
 }
 function removePanel(entry){
  if(entry.track&&menuWindow)releaseMenuWindows(entry);
  look.closeSubmenu(entry.panel);entry.panel.remove();doc.removeEventListener('pointerdown',entry.outside,true);doc.removeEventListener('keydown',entry.key,true);
 }
 function finish(row=null){
  const entry=active;
  if(!entry||entry.closing||row&&(entry.picker||row.state&3||row.type&0x800||row.children))return;
  if(row?.customPaint){
   const sameTarget=()=>row.target&&world.getShlGlobals().field510===row.target;
   if(!sameTarget())return endPopup(entry,null);
   // Keep the native popup owner and target until OK or cancellation. The
   // dialog needs the keyboard and pointer listeners released while editing.
   const initial=currentToyPaintRgb(world);
   removePanel(entry);
   entry.picker=openToyPaintColorPicker(container,initial,rgb=>toyPaintPreview(world,rgb),rgb=>{
    if(active!==entry||entry.closing)return;
    endPopup(entry,rgb&&sameTarget()?{id:customToyPaint(world,rgb)}:null);
   },i18n.t);
   return;
  }
  endPopup(entry,row);
 }
 function endPopup(entry,row){
  entry.closing=true;
  if(entry.picker)entry.picker.close();else removePanel(entry);
  if(entry.track)finishTrack(entry,row);else endCustom(entry.hwnd,row);
 }
 function endCustom(hwnd,row){
  world.getShlGlobals().flag554=0;
  world.global6587ed=0;world.global6587ec=0;if(world.getCapture())world.releaseCapture();
  active=null; //407f8e clears the live popup only after capture/window cleanup.
  if(row)sendFinal(hwnd,0x111,row.id,0);
  else sendFinal(hwnd,0x861,0x84a50000,0);
 }
 function finishTrack(entry,row){
  active=null;
  if(entry.checks){row?.toggle();return;}
  send(entry.hwnd,0x11f,0xffff0000,0);
  if(entry.exitLoop)send(entry.hwnd,0x212,1,0);
  if(row){if(typeof world.postMessageA!=='function')throw Error('Browser native popup requires postMessageA.');world.postMessageA(entry.hwnd,0x111,row.id,0);}
 }
 // Port presentation override: Fantasy Castle and Haunted Mansion
 // have LoadInfo flags 0x1 (RCDATA 1003 +0x48, no travel bit 0x40), so 408db0
 // inserts them with the home scenes, between the first two separators. The browser
 // shows them in the travel group after the second separator, before the first row
 // there whose label sorts after theirs (that group is in catalog order, alphabetical).
 // Only the DOM order changes: the native menu, positions (index), command IDs, states
 // and goto.* keys are unchanged, and hiding applies to the reordered rows.
 const TRAVEL_GROUP=new Set(['goto.fantasy_castle','goto.haunted_mansion']);
 function gotoOrder(items){
  const order=items.map((row,index)=>({row,index})),separators=order.filter(e=>e.row.type&0x800);if(separators.length<2)return order;
  const home=order.slice(order.indexOf(separators[0])+1,order.indexOf(separators[1])),moved=home.filter(e=>TRAVEL_GROUP.has(menuControlKey('goto',e.row.text))),rest=order.filter(e=>!moved.includes(e)),key=e=>label(e.row.text).toLowerCase();
  for(const e of moved){let at=rest.indexOf(separators[1])+1;while(at<rest.length&&!(rest[at].row.type&0x800)&&key(rest[at])<key(e))at++;rest.splice(at,0,e);}
  return rest;
 }
 // kind 'custom' is the 407cc0 window (thick frame), 'track' a Windows popup menu.
 function panelAt(x,y,kind){return look.panel(kind,container,x,y);}
 // Measure after insertion: popups stay inside the native desktop even when
 // the browser is taller, and long lists scroll without compressing their rows.
 function fit(panel,x,y){const left=Math.max(0,Math.min(x,container.clientWidth-panel.offsetWidth)),top=Math.max(0,Math.min(y,container.clientHeight-panel.offsetHeight));panel.style.left=`${left}px`;panel.style.top=`${top}px`;look.moved(panel,left,top);}
 function rowButton(row){const button=look.row(row,label(row.text));
  if(row.customPaint)button.setAttribute('aria-haspopup','dialog');
  if(Number.isInteger(row.paintColor)&&row.paintColor>=0&&row.paintColor<NATIVE_TOY_COLOR_COUNT){
   //407408..407507 draws all ten original palette shades, not one flat RGB.
   const palette=world.global662cd8;if(!(palette instanceof Uint8Array)||palette.length<1024)throw Error('Browser paint popup requires the original palette.');
   const stops=[];for(let shade=0;shade<10;shade++){const at=(row.paintColor*10+10+shade)*4;stops.push(`rgb(${palette[at+2]}, ${palette[at+1]}, ${palette[at]}) ${shade*10}% ${(shade+1)*10}%`);}
   const swatch=doc.createElement('span');swatch.setAttribute('aria-hidden','true');Object.assign(swatch.style,{display:'inline-block',flexShrink:'0',width:'100px',height:'14px',marginLeft:'10px',verticalAlign:'middle',border:'1px solid ButtonShadow',background:`linear-gradient(to right, ${stops.join(', ')})`});button.appendChild(swatch);button.dataset.paintColor=String(row.paintColor);button.setAttribute('aria-label',row.text);
  }
  return button;
 }
 function current(panel){
  let level=panel,parent=null;
  while(look.state(level).sub){parent=level;level=look.state(level).sub;}
  return{level,parent};
 }
 function show(menu,flags,x,y,reserved,hwnd,rect){
  if(flags!==0||reserved!==0||rect!==0)throw Error('Browser native popup requires recovered zero popup flags.');
  if(active)return 1;
  const rows=resources.menuItems(menu);
  // The shell blocks input before the Nursery's filtered list reaches us.
  // With no rows there is no panel to receive Escape or an outside click.
  if(rows.length===0){endCustom(hwnd,null);return 1;}
  if(rows.some(row=>row.children))throw Error('Browser native popup requires recovered submenu presentation.');
  const items=adoptionMenuRows(world,paintRows(rows));
  world.releaseCapture(); //407d63 releases the previous client capture.
  const panel=panelAt(x,y,'custom');panel.dataset.nativePopup='true';
  if(items.some(row=>row.species))panel.dataset.nativeAdoptionMenu='true';
  // 407cc0 hooks the thread's keyboard (WH_KEYBOARD 408bb0): every key press goes to
  // the menu window 408510 as WM_KEYDOWN (VK_RETURN as WM_CHAR 0xd) and is taken.
  // VK_ESCAPE and VK_MENU end the menu with no row (+40 = -1); VK_UP/VK_DOWN step +40
  // over every row, wrapping (-1 steps to the last or the first); WM_CHAR 0xd ends it
  // with row +40 unless that row is grayed (MessageBeep(-1), which a browser cannot
  // sound; the menu stays). Any other key is ignored. Nothing is selected at WM_CREATE.
  // Only the leaf of a species or breed submenu chooses the preview.
  // Each level keeps the original synchronous WM_COMMAND delivery.
  function fill(level,options){
   options.forEach((row,index)=>{
    if(row.type&0x800){level.appendChild(look.separator());return;}
    const button=rowButton(row);
    if(row.id!==undefined)button.dataset.commandId=String(row.id);
    if(row.children){button.setAttribute('aria-haspopup','menu');button.dataset.nativeSubmenu=row.text;}
    button.addEventListener('click',()=>{
     if(active?.panel===panel){if(row.children)openChoices(level,index);else finish(row);}
    });
    level.appendChild(button);
   });
  }
  function openChoices(level,index){
   const state=look.state(level),row=state.rows[index]?.source;
   if(!row?.children||row.state&3||active?.panel!==panel)return;
   if(state.subIndex===index)return state.sub;
   look.select(level,index);
   const child=panelAt(0,0,row.species?'custom':'track');child.dataset.nativeSubmenuPanel='true';child.dataset.nativeAdoptionMenu='true';
   fill(child,row.children);
   container.appendChild(child);look.cascade(level,state.rows[index].el,child);look.reveal(child);
   return child;
  }
  const outside=e=>{if(!look.contains(panel,e.target))finish();},key=e=>{
   e.stopPropagation();const name=e.key,{level,parent}=current(panel),{selected,rows}=look.state(level),row=rows[selected]?.source;
   if(parent&&(name==='ArrowLeft'||name==='Escape')){e.preventDefault();look.closeSubmenu(parent);look.keySelect(parent,look.state(parent).selected);}
   else if(name==='Escape'||name==='Alt'){e.preventDefault();finish();}
   else if(name==='ArrowDown'||name==='ArrowUp'){e.preventDefault();let index=selected+(name==='ArrowDown'?1:-1);if(index<0)index=rows.length-1;else if(index>=rows.length)index=0;look.keySelect(level,index);}
   else if((name==='ArrowRight'||name==='Enter'||name===' ')&&row?.children){
    e.preventDefault();const child=openChoices(level,selected);if(child)look.keySelect(child,0);
   }else if(name==='Enter'||(parent&&name===' ')){
    e.preventDefault();
    if(row)finish(row);else if(!parent&&selected<0)finish();
   }else unused(e,name);
  };
  active={panel,hwnd,outside,key,openChoices};
  fill(panel,items);
  doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',key,true);container.appendChild(panel);look.layout(panel);look.reveal(panel);hold(panel);return 1;
 }
 function trackPopupMenu(menu,flags,x,y,reserved,hwnd,rect){
  if((flags&~2)!==0||reserved!==0||rect!==0)throw Error('Browser TrackPopupMenu requires the recovered flags (0 or TPM_RIGHTBUTTON), zero reserved word and rectangle.');
  if(active)return 0;
  send(hwnd,0x117,menu,0);
  const rows=resources.menuItems(menu);
  if(rows.length===0){send(hwnd,0x11f,0xffff0000,0);return 0;}
  return trackRows(menu,hwnd,x,y,paintRows(rows),false);
 }
 // Port checkboxes share menu placement and keyboard navigation. They have
 // no underlying Windows menu handle or commands to send to the game.
 function checks(x,y,items){
  if(active||!items.length)return 0;
  return trackRows(null,null,x,y,items.map(item=>({...item,type:0,state:item.checked?8:0})),true);
 }
 function trackRows(menu,hwnd,x,y,rows,checks){
  const panel=panelAt(x,y,'track');panel.dataset.nativePopup='true';panel.dataset.nativeTrackPopup='true';
  // The press that ends the menu is down while the closing WM_MENUSELECT runs (GetAsyncKeyState, GetCursorPos).
  const outside=e=>{if(!look.contains(panel,e.target)){observePress?.(e);finish();}};
  // The Windows menu loop takes every key while the menu is up; nothing is
  // highlighted when it opens. Keys act on the current menu, the innermost open
  // submenu: Up/Down move the highlight, wrapping, over every row but separators
  // (a grayed row is highlighted but not chosen); Home/End go to the first/last
  // row; Right, Enter or Space on a submenu row opens it with its first row
  // highlighted; Left and Escape close an open submenu; Escape, Alt or F10 in the
  // top menu end it. Enter or Space ends the menu with the highlighted row's
  // command, or with none when that row is grayed or no row is highlighted. A
  // character chooses the row whose access key (&) it is, or highlights the next
  // such row when several share it. An unmatched character goes to the owner as
  // WM_MENUCHAR, which no Petz 5 procedure handles, so DefWindowProc's 0
  // (MNC_IGNORE) applies: a beep, which a browser cannot sound; the menu stays.
  // https://learn.microsoft.com/en-us/windows/win32/menurc/about-menus#keyboard-access-to-menus
  // https://learn.microsoft.com/en-us/windows/win32/menurc/wm-menuchar
  const meta=new Map(),handles=new Map([[panel,menu]]),rowsOf=level=>look.state(level).rows;
  const step=(level,from,dir)=>{const items=rowsOf(level),n=items.length;let i=from;for(let k=0;k<n;k++){i=dir>0?(i+1)%n:i<=0?n-1:i-1;if(items[i].kind!=='separator')return i;}return -1;};
  function access(level,from,char){const items=rowsOf(level),n=items.length,found=[];for(let k=1;k<=n;k++){const i=(Math.max(from,-1)+k)%n;if(items[i].kind!=='separator'&&mnemonic(meta.get(items[i].el).row.text)===char.toUpperCase())found.push(i);}return found;}
  function openSubmenu(parent,button){const m=meta.get(button);if(m.disabled||active!==entry)return null;look.select(parent,rowsOf(parent).findIndex(r=>r.el===button));if(active!==entry)return null;send(hwnd,0x117,m.row.children,m.index); /*highlighted (WM_MENUSELECT) before WM_INITMENUPOPUP*/const child=panelAt(0,0,'track');child.dataset.nativeSubmenuPanel='true';handles.set(child,m.row.children);fill(child,resources.menuItems(m.row.children),m.control);container.appendChild(child);look.cascade(parent,button,child);look.reveal(child);return child;}
  function choose(level,index){
   const r=rowsOf(level)[index];if(!r||r.kind==='separator'){finish();return;}
   const m=meta.get(r.el);
   if(m.row.children){const child=openSubmenu(level,r.el),first=child?step(child,-1,1):-1;if(first>=0)look.keySelect(child,first);return;}
   if(m.disabled)finish();else finish(m.row);
  }
  const key=e=>{
   e.stopPropagation();const name=e.key,{level,parent}=current(panel),selected=look.state(level).selected;
   const back=()=>{look.closeSubmenu(parent);look.keySelect(parent,look.state(parent).selected);};
   if(name==='Escape'){e.preventDefault();if(parent)back();else finish();}
   else if(name==='Alt'||name==='F10'){e.preventDefault();finish();}
   else if(name==='ArrowDown'||name==='ArrowUp'||name==='Home'||name==='End'){e.preventDefault();const index=step(level,name==='Home'||name==='End'?-1:selected,name==='ArrowDown'||name==='Home'?1:-1);if(index>=0)look.keySelect(level,index);}
   else if(name==='ArrowLeft'){e.preventDefault();if(parent)back();}
   else if(name==='ArrowRight'){e.preventDefault();const r=rowsOf(level)[selected];if(r&&r.kind!=='separator'&&meta.get(r.el).row.children)choose(level,selected);}
   else if(name==='Enter'||name===' '){e.preventDefault();choose(level,selected);}
   else if(name.length===1&&!e.ctrlKey&&!e.metaKey){e.preventDefault();const found=access(level,selected,name);if(found.length)look.keySelect(level,found[0]);if(found.length===1)choose(level,found[0]);}
   else unused(e,name);
  };
  // WM_EXITMENULOOP(TRUE) after the closing WM_MENUSELECT reaches owner
  // dialogs (the Editor clears Shell +554 there); the main windows' handling
  // of it is not recovered, so they keep the previous sequence.
  const shell=world.getShlGlobals?.(),exitLoop=Boolean(shell)&&hwnd!==shell.field540&&hwnd!==shell.field544;
  const entry={track:true,checks,panel,hwnd,outside,key,exitLoop,meta,handles,windows:[]};active=entry;let shown=0;
  function fill(parent,items,path){
   let separators=0,emptied=0,groupHidden=false,groupShown=false;
   // Port presentation override: the Go To popup shows each run of consecutive
   // separators as one line (408db0 leaves two in a row where a group has no
   // rows, such as the travel group of a catalog without travel scenes).
   const separate=()=>{for(let n=path==='goto'?Math.min(1,separators-emptied):separators-emptied;n>0;n--)parent.appendChild(look.separator());separators=emptied=0;};
   (path==='goto'?gotoOrder(items):items.map((row,index)=>({row,index}))).forEach(({row,index})=>{
    if(row.type&0x800){if(groupHidden&&!groupShown)emptied++;separators++;groupHidden=groupShown=false;return;}
    const control=path&&menuControlKey(path,row.text),command='command.'+row.id;
    if(path==='goto'&&row.id===0x2b0b&&uiConfiguration.desktopScene!==true){groupHidden=true;return;}
    if(path==='goto'&&uiConfiguration.desktopBuild&&(row.id===11020||row.id===11022)){groupHidden=true;return;}
    if(path&&(policy.hidden(control)||(!row.children&&policy.hidden(command)))){groupHidden=true;return;}
    separate();groupShown=true;if(parent===panel)shown++;
    const button=rowButton(row),disabled=Boolean(row.state&3)||Boolean(path&&(!policy.allowed(control)||(!row.children&&!policy.allowed(command))));if(disabled)button.disabled=true;
    meta.set(button,{row,index,control,disabled});
    if(row.children){button.setAttribute('aria-haspopup','menu');button.dataset.nativeSubmenu=label(row.text);
     button.addEventListener('click',()=>openSubmenu(parent,button));}
    else{
     if(checks){button.dataset.caseOption=row.key;button.setAttribute('role','menuitemcheckbox');button.setAttribute('aria-checked',String(row.checked));}
     else if(row.id!==undefined)button.dataset.commandId=String(row.id);
     button.addEventListener('click',()=>{if(active===entry&&!disabled)finish(row);});
    }
    parent.appendChild(button);
   });
   if(groupHidden&&!groupShown)emptied++;separate();
  }
  const path=!checks&&menu===world.global658868?.field5c?'goto':null;fill(panel,rows,path);
  if(path&&!shown){active=null;send(hwnd,0x11f,0xffff0000,0);return 0;}
  doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',key,true);container.appendChild(panel);look.layout(panel);fit(panel,x,y);look.reveal(panel);hold(panel);return 1;
 }
 // GetWindowTextA and GetParent are recovered only for the menu windows (the Editor's 100158f0 asks them).
 const menuOnly=(name,hwnd)=>{if(!isMenuWindow(hwnd))throw Error(`Browser native popup recovers ${name} only for an open menu window.`);};
 const getWindowTextA=(hwnd,out,count)=>{menuOnly('GetWindowTextA',hwnd);if(count>0)out[0]=0;return 0;},getParent=hwnd=>{menuOnly('GetParent',hwnd);return null;};
 return{checks,cancel:()=>finish(),diagnostics:()=>({open:active!==null}),menuWindows,isMenuWindow,hostServices:{showNativeBrowserPopup407cc0:(_owner,...args)=>show(...args),trackPopupMenu,getWindowTextA,getParent}};
}
