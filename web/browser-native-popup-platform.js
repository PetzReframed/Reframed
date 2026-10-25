// Browser presentation boundary for WinMenu407cc0/407ee0. Native builds the
// rows and chooses the slot; this adapter replaces HWND/GDI/hooks with DOM.
// Selection sends the original WM_COMMAND; cancellation sends861/84a50000.
// It does not implement the original custom menu's GDI layout or hook ABI.
export function createBrowserNativePopupPlatform(world,{resources,container,sendMessage}={}){
 if(!resources?.menuItems||!container?.ownerDocument||typeof sendMessage!=='function')throw Error('Browser native popup requires owned menus, container, and synchronous window dispatch.');
 const doc=container.ownerDocument;let active=null;
 const send=(...args)=>{const result=sendMessage(...args);if(result?.then)throw Error('Browser native popup requires synchronous window dispatch.');return result;};
 function finish(index=-1){
  if(!active||active.closing)return;const entry=active;if(index>=0){const row=entry.rows[index];if(!row||row.state&3||row.type&0x800||row.children)return;}
  entry.closing=true;entry.panel.remove();doc.removeEventListener('pointerdown',entry.outside,true);doc.removeEventListener('keydown',entry.key,true);
  world.getShlGlobals().flag554=0;
  world.global6587ed=0;world.global6587ec=0;if(world.getCapture())world.releaseCapture();
  active=null; //407f8e clears the live popup only after capture/window cleanup.
  if(index>=0)send(entry.hwnd,0x111,entry.rows[index].id,0);
  else send(entry.hwnd,0x861,0x84a50000,0);
 }
 function show(menu,flags,x,y,reserved,hwnd,rect){
  if(flags!==0||reserved!==0||rect!==0)throw Error('Browser native popup requires recovered zero popup flags.');
  if(active)return 1;
  const rows=resources.menuItems(menu);if(rows.length===0)return 1;if(rows.some(row=>row.children))throw Error('Browser native popup requires recovered submenu presentation.');
  world.releaseCapture(); //407d63 releases the previous client capture.
  const panel=doc.createElement('div');panel.setAttribute('role','menu');panel.dataset.nativePopup='true';Object.assign(panel.style,{position:'absolute',left:`${x}px`,top:`${y}px`,zIndex:'1000',display:'flex',flexDirection:'column',maxHeight:'80vh',overflow:'auto',minWidth:'160px',background:'ButtonFace',color:'ButtonText',padding:'3px',border:'1px solid ButtonShadow'});
  const outside=e=>{if(!panel.contains(e.target))finish();},key=e=>{if(e.key==='Escape'){e.preventDefault();finish();}};
  active={panel,rows,hwnd,outside,key};
  rows.forEach((row,index)=>{if(row.type&0x800){panel.appendChild(doc.createElement('hr'));return;}if(row.children)throw Error('Browser native popup requires recovered submenu presentation.');const button=doc.createElement('button');button.type='button';button.setAttribute('role','menuitem');button.dataset.commandId=String(row.id);button.textContent=row.text.replace(/&&/g,'\0').replace(/&/g,'').replace(/\0/g,'&');button.disabled=Boolean(row.state&3);Object.assign(button.style,{textAlign:'left',font:'12px Tahoma, sans-serif',padding:'5px 10px'});button.addEventListener('click',()=>finish(index));panel.appendChild(button);});
  container.appendChild(panel);doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',key,true);panel.querySelector('button:not(:disabled)')?.focus();return 1;
 }
 return{cancel:()=>finish(),diagnostics:()=>({open:active!==null}),hostServices:{showNativeBrowserPopup407cc0:(_owner,...args)=>show(...args),trackPopupMenu:()=>{throw Error('Browser native popup requires a modal TrackPopupMenu continuation.');}}};
}
