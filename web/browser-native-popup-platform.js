// Browser presentation boundary for WinMenu407cc0/407ee0 and TrackPopupMenu.
// Native builds the rows and chooses the slot; this adapter replaces
// HWND/GDI/hooks with DOM. Custom selection sends the original WM_COMMAND and
// cancellation sends861/84a50000. It does not implement the original custom
// menu's GDI layout or hook ABI.
// TrackPopupMenu (405b70's standard path, used by Go To) presents the menu
// without blocking its caller. In Windows the call is modal, but its menu loop
// keeps dispatching WM_TIMER to the window, and Shell +554 (set by 405b70) holds
// the world update until WinMenu406920 receives the closing WM_MENUSELECT.
// The rows are owner-drawn in the original (area icons); the DOM shows their
// labels. Opening a popup or submenu sends WM_INITMENUPOPUP; closing sends
// WM_MENUSELECT(0xffff0000,NULL); a chosen row is posted as WM_COMMAND.
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-trackpopupmenu
export function createBrowserNativePopupPlatform(world,{resources,container,sendMessage}={}){
 if(!resources?.menuItems||!container?.ownerDocument||typeof sendMessage!=='function')throw Error('Browser native popup requires owned menus, container, and synchronous window dispatch.');
 const doc=container.ownerDocument;let active=null;
 const send=(...args)=>{const result=sendMessage(...args);if(result?.then)throw Error('Browser native popup requires synchronous window dispatch.');return result;};
 const label=text=>text.replace(/&&/g,'\0').replace(/&/g,'').replace(/\0/g,'&');
 function finish(index=-1){
  if(!active||active.closing)return;const entry=active;
  if(entry.track)return finishTrack(entry,typeof index==='object'?index:null);
  if(index>=0){const row=entry.rows[index];if(!row||row.state&3||row.type&0x800||row.children)return;}
  entry.closing=true;entry.panel.remove();doc.removeEventListener('pointerdown',entry.outside,true);doc.removeEventListener('keydown',entry.key,true);
  world.getShlGlobals().flag554=0;
  world.global6587ed=0;world.global6587ec=0;if(world.getCapture())world.releaseCapture();
  active=null; //407f8e clears the live popup only after capture/window cleanup.
  if(index>=0)send(entry.hwnd,0x111,entry.rows[index].id,0);
  else send(entry.hwnd,0x861,0x84a50000,0);
 }
 function finishTrack(entry,row){
  if(row&&(row.state&3||row.type&0x800||row.children))return;
  entry.closing=true;entry.panel.remove();doc.removeEventListener('pointerdown',entry.outside,true);doc.removeEventListener('keydown',entry.key,true);
  active=null;
  send(entry.hwnd,0x11f,0xffff0000,0);
  if(row){if(typeof world.postMessageA!=='function')throw Error('Browser native popup requires postMessageA.');world.postMessageA(entry.hwnd,0x111,row.id,0);}
 }
 function panelAt(x,y){const panel=doc.createElement('div');panel.setAttribute('role','menu');panel.dataset.nativePopup='true';Object.assign(panel.style,{position:'absolute',left:`${x}px`,top:`${y}px`,zIndex:'1000',display:'flex',flexDirection:'column',boxSizing:'border-box',maxHeight:`${container.clientHeight}px`,maxWidth:`${container.clientWidth}px`,overflow:'auto',minWidth:`${Math.min(160,container.clientWidth)}px`,background:'ButtonFace',color:'ButtonText',padding:'3px',border:'1px solid ButtonShadow'});return panel;}
 // Measure after insertion: popups stay inside the native desktop even when
 // the browser is taller, and long lists scroll without compressing their rows.
 function fit(panel,x,y){panel.style.left=`${Math.max(0,Math.min(x,container.clientWidth-panel.offsetWidth))}px`;panel.style.top=`${Math.max(0,Math.min(y,container.clientHeight-panel.offsetHeight))}px`;}
 function rowButton(row){const button=doc.createElement('button');button.type='button';button.setAttribute('role','menuitem');button.textContent=label(row.text);button.disabled=Boolean(row.state&3);Object.assign(button.style,{flexShrink:'0',textAlign:'left',font:'12px Tahoma, sans-serif',padding:'5px 10px'});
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
  const panel=panelAt(x,y);
  const outside=e=>{if(!panel.contains(e.target))finish();},key=e=>{if(e.key==='Escape'){e.preventDefault();finish();}};
  active={panel,rows,hwnd,outside,key};
  rows.forEach((row,index)=>{if(row.type&0x800){const separator=doc.createElement('hr');separator.style.flexShrink='0';panel.appendChild(separator);return;}const button=rowButton(row);button.dataset.commandId=String(row.id);button.addEventListener('click',()=>finish(index));panel.appendChild(button);});
  container.appendChild(panel);fit(panel,x,y);doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',key,true);panel.querySelector('button:not(:disabled)')?.focus();return 1;
 }
 function trackPopupMenu(menu,flags,x,y,reserved,hwnd,rect){
  if(flags!==0||reserved!==0||rect!==0)throw Error('Browser TrackPopupMenu requires the recovered zero flags, reserved word and rectangle.');
  if(active)return 0;
  send(hwnd,0x117,menu,0);
  const rows=resources.menuItems(menu);
  if(rows.length===0){send(hwnd,0x11f,0xffff0000,0);return 0;}
  const panel=panelAt(x,y);panel.dataset.nativeTrackPopup='true';
  const outside=e=>{if(!panel.contains(e.target))finish();},key=e=>{if(e.key==='Escape'){e.preventDefault();finish();}};
  const entry={track:true,panel,hwnd,outside,key};active=entry;
  function fill(parent,items){
   items.forEach((row,index)=>{
    if(row.type&0x800){const separator=doc.createElement('hr');separator.style.flexShrink='0';parent.appendChild(separator);return;}
    const button=rowButton(row);
    if(row.children){button.setAttribute('aria-haspopup','menu');button.dataset.nativeSubmenu=label(row.text);
     button.addEventListener('click',()=>{if(button.disabled||active!==entry)return;send(hwnd,0x117,row.children,index);const child=doc.createElement('div');child.setAttribute('role','menu');Object.assign(child.style,{display:'flex',flexDirection:'column',flexShrink:'0',paddingLeft:'12px'});fill(child,resources.menuItems(row.children));button.replaceWith(child);fit(panel,x,y);child.querySelector('button:not(:disabled)')?.focus();});}
    else{button.dataset.commandId=String(row.id);button.addEventListener('click',()=>{if(active===entry)finish(row);});}
    parent.appendChild(button);
   });
  }
  fill(panel,rows);
  container.appendChild(panel);fit(panel,x,y);doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',key,true);panel.querySelector('button:not(:disabled)')?.focus();return 1;
 }
 return{cancel:()=>finish(),diagnostics:()=>({open:active!==null}),hostServices:{showNativeBrowserPopup407cc0:(_owner,...args)=>show(...args),trackPopupMenu}};
}
