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
// browser-native-popup-look.js draws them with the original metrics. Opening a popup or submenu sends WM_INITMENUPOPUP; closing sends
// WM_MENUSELECT(0xffff0000,NULL); a chosen row is posted as WM_COMMAND.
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
import {createUiAvailability,menuControlKey} from './ui-availability.js';
import {createBrowserNativePopupLook} from './browser-native-popup-look.js';
// WinMenu::EndMenu 407ee0 ends with SendMessageA(owner,WM_COMMAND row) or (861,
// 84a50000) and returns, so nothing follows it: sendFinalMessage (default
// sendMessage) may let a dialog owner finish that message after a modal step.
export function createBrowserNativePopupPlatform(world,{resources,container,uiConfiguration={},sendMessage,sendFinalMessage=sendMessage,readBitmap=null}={}){
 if(!resources?.menuItems||!container?.ownerDocument||typeof sendMessage!=='function')throw Error('Browser native popup requires owned menus, container, and synchronous window dispatch.');
 const doc=container.ownerDocument,policy=createUiAvailability(uiConfiguration);let active=null;
 // WinMenu 658868 +14 holds bitmap 507 (the runaway stamp) loaded by its constructor 406740.
 const look=createBrowserNativePopupLook({doc,readBitmap,runawayBitmap:()=>world.global658868?.field14??null});
 const send=(...args)=>{const result=sendMessage(...args);if(result?.then)throw Error('Browser native popup requires synchronous window dispatch.');return result;};
 const sendFinal=(...args)=>{const result=sendFinalMessage(...args);if(result?.then)throw Error('Browser native popup requires synchronous window dispatch.');return result;};
 const label=text=>text.replace(/&&/g,'\0').replace(/&/g,'').replace(/\0/g,'&');
 function finish(index=-1){
  if(!active||active.closing)return;const entry=active;
  if(entry.track)return finishTrack(entry,typeof index==='object'?index:null);
  if(index>=0){const row=entry.rows[index];if(!row||row.state&3||row.type&0x800||row.children)return;}
  entry.closing=true;entry.panel.remove();doc.removeEventListener('pointerdown',entry.outside,true);doc.removeEventListener('keydown',entry.key,true);
  world.getShlGlobals().flag554=0;
  world.global6587ed=0;world.global6587ec=0;if(world.getCapture())world.releaseCapture();
  active=null; //407f8e clears the live popup only after capture/window cleanup.
  if(index>=0)sendFinal(entry.hwnd,0x111,entry.rows[index].id,0);
  else sendFinal(entry.hwnd,0x861,0x84a50000,0);
 }
 function finishTrack(entry,row){
  if(row&&(row.state&3||row.type&0x800||row.children))return;
  entry.closing=true;look.closeSubmenu(entry.panel);entry.panel.remove();doc.removeEventListener('pointerdown',entry.outside,true);doc.removeEventListener('keydown',entry.key,true);
  active=null;
  send(entry.hwnd,0x11f,0xffff0000,0);
  if(entry.exitLoop)send(entry.hwnd,0x212,1,0);
  if(row){if(typeof world.postMessageA!=='function')throw Error('Browser native popup requires postMessageA.');world.postMessageA(entry.hwnd,0x111,row.id,0);}
 }
 // Port presentation override (owner request): Fantasy Castle and Haunted Mansion
 // have LoadInfo flags 0x1 (RCDATA 1003 +0x48, no travel bit 0x40), so 408db0
 // inserts them with the home scenes after Adoption Center. The browser shows them
 // in the travel group after the first separator, before the first row there whose
 // label sorts after theirs (that group is in catalog order, alphabetical). Only the
 // DOM order changes: the native menu, positions (index), command IDs, states and
 // goto.* keys are unchanged, and hiding applies to the reordered rows.
 const TRAVEL_GROUP=new Set(['goto.fantasy_castle','goto.haunted_mansion']);
 function gotoOrder(items){
  const order=items.map((row,index)=>({row,index})),first=order.findIndex(e=>e.row.type&0x800);if(first<0)return order;
  const moved=order.slice(0,first).filter(e=>TRAVEL_GROUP.has(menuControlKey('goto',e.row.text))),rest=order.filter(e=>!moved.includes(e)),key=e=>label(e.row.text).toLowerCase();
  for(const e of moved){let at=rest.findIndex(x=>x.row.type&0x800)+1;while(at<rest.length&&!(rest[at].row.type&0x800)&&key(rest[at])<key(e))at++;rest.splice(at,0,e);}
  return rest;
 }
 // kind 'custom' is the 407cc0 window (thick frame), 'track' a Windows popup menu.
 function panelAt(x,y,kind){return look.panel(kind,container,x,y);}
 // Measure after insertion: popups stay inside the native desktop even when
 // the browser is taller, and long lists scroll without compressing their rows.
 function fit(panel,x,y){const left=Math.max(0,Math.min(x,container.clientWidth-panel.offsetWidth)),top=Math.max(0,Math.min(y,container.clientHeight-panel.offsetHeight));panel.style.left=`${left}px`;panel.style.top=`${top}px`;look.moved(panel,left,top);}
 function rowButton(row){const button=look.row(row,label(row.text));
  if(Number.isInteger(row.paintColor)&&row.paintColor>=0&&row.paintColor<14){
   //407408..407507 draws all ten original palette shades, not one flat RGB.
   const palette=world.global662cd8;if(!(palette instanceof Uint8Array)||palette.length<1024)throw Error('Browser paint popup requires the original palette.');
   const stops=[];for(let shade=0;shade<10;shade++){const at=(row.paintColor*10+10+shade)*4;stops.push(`rgb(${palette[at+2]}, ${palette[at+1]}, ${palette[at]}) ${shade*10}% ${(shade+1)*10}%`);}
   const swatch=doc.createElement('span');swatch.setAttribute('aria-hidden','true');Object.assign(swatch.style,{display:'inline-block',width:'100px',height:'14px',marginLeft:'10px',verticalAlign:'middle',border:'1px solid ButtonShadow',background:`linear-gradient(to right, ${stops.join(', ')})`});button.appendChild(swatch);button.dataset.paintColor=String(row.paintColor);button.setAttribute('aria-label',row.text);
  }
  return button;
 }
 function show(menu,flags,x,y,reserved,hwnd,rect){
  if(flags!==0||reserved!==0||rect!==0)throw Error('Browser native popup requires recovered zero popup flags.');
  if(active)return 1;
  const rows=resources.menuItems(menu);if(rows.length===0)return 1;if(rows.some(row=>row.children))throw Error('Browser native popup requires recovered submenu presentation.');
  world.releaseCapture(); //407d63 releases the previous client capture.
  const panel=panelAt(x,y,'custom');panel.dataset.nativePopup='true';
  const outside=e=>{if(!panel.contains(e.target))finish();},key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish();}};
  active={panel,rows,hwnd,outside,key};
  rows.forEach((row,index)=>{if(row.type&0x800){panel.appendChild(look.separator());return;}const button=rowButton(row);button.dataset.commandId=String(row.id);button.addEventListener('click',()=>finish(index));panel.appendChild(button);});
  doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',key,true);container.appendChild(panel);look.layout(panel);look.reveal(panel);panel.querySelector('button:not(:disabled)')?.focus();return 1;
 }
 function trackPopupMenu(menu,flags,x,y,reserved,hwnd,rect){
  if((flags&~2)!==0||reserved!==0||rect!==0)throw Error('Browser TrackPopupMenu requires the recovered flags (0 or TPM_RIGHTBUTTON), zero reserved word and rectangle.');
  if(active)return 0;
  send(hwnd,0x117,menu,0);
  const rows=resources.menuItems(menu);
  if(rows.length===0){send(hwnd,0x11f,0xffff0000,0);return 0;}
  const panel=panelAt(x,y,'track');panel.dataset.nativePopup='true';panel.dataset.nativeTrackPopup='true';
  const outside=e=>{if(!look.contains(panel,e.target))finish();},key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish();}};
  // WM_EXITMENULOOP(TRUE) after the closing WM_MENUSELECT reaches owner
  // dialogs (the Editor clears Shell +554 there); the main windows' handling
  // of it is not recovered, so they keep the previous sequence.
  const shell=world.getShlGlobals?.(),exitLoop=Boolean(shell)&&hwnd!==shell.field540&&hwnd!==shell.field544;
  const entry={track:true,panel,hwnd,outside,key,exitLoop};active=entry;let shown=0;
  function fill(parent,items,path){
   let separators=0,emptied=0,groupHidden=false,groupShown=false;
   // Port presentation override (owner request): the Go To popup shows each run of
   // consecutive separators (two after the travel group in 408db0's menu) as one line.
   const separate=()=>{for(let n=path==='goto'?Math.min(1,separators-emptied):separators-emptied;n>0;n--)parent.appendChild(look.separator());separators=emptied=0;};
   (path==='goto'?gotoOrder(items):items.map((row,index)=>({row,index}))).forEach(({row,index})=>{
    if(row.type&0x800){if(groupHidden&&!groupShown)emptied++;separators++;groupHidden=groupShown=false;return;}
    const control=path&&menuControlKey(path,row.text),command='command.'+row.id;
    if(path&&(policy.hidden(control)||(!row.children&&policy.hidden(command)))){groupHidden=true;return;}
    separate();groupShown=true;if(parent===panel)shown++;
    const button=rowButton(row);if(path&&(!policy.allowed(control)||(!row.children&&!policy.allowed(command))))button.disabled=true;
    if(row.children){button.setAttribute('aria-haspopup','menu');button.dataset.nativeSubmenu=label(row.text);
     button.addEventListener('click',()=>{if(button.disabled||active!==entry)return;send(hwnd,0x117,row.children,index);const child=panelAt(0,0,'track');child.dataset.nativeSubmenuPanel='true';fill(child,resources.menuItems(row.children),control);container.appendChild(child);look.cascade(parent,button,child);look.reveal(child);child.querySelector('button:not(:disabled)')?.focus();});}
    else{button.dataset.commandId=String(row.id);button.addEventListener('click',()=>{if(active===entry&&!button.disabled)finish(row);});}
    parent.appendChild(button);
   });
   if(groupHidden&&!groupShown)emptied++;separate();
  }
  const path=menu===world.global658868?.field5c?'goto':null;fill(panel,rows,path);
  if(path&&!shown){active=null;send(hwnd,0x11f,0xffff0000,0);return 0;}
  doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',key,true);container.appendChild(panel);look.layout(panel);fit(panel,x,y);look.reveal(panel);panel.querySelector('button:not(:disabled)')?.focus();return 1;
 }
 return{cancel:()=>finish(),diagnostics:()=>({open:active!==null}),hostServices:{showNativeBrowserPopup407cc0:(_owner,...args)=>show(...args),trackPopupMenu}};
}
