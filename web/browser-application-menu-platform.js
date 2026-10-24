// Render the actual imported menu tree inside its game window. Opening a popup
// first invokes the original WM_INITMENUPOPUP and commands return through the
// registered window procedure. No labels or command IDs are synthesized.
export function createBrowserApplicationMenuPlatform(resources,{sendMessage}={}){
 if(!resources?.menuItems||typeof sendMessage!=='function')throw Error('Browser application menu requires owned resources and synchronous dispatch.');
 const label=text=>text.replace(/&&/g,'\0').replace(/&/g,'').replace(/\0/g,'&');
 const send=(...a)=>{const r=sendMessage(...a);if(r?.then)throw Error('Browser application menu requires synchronous window dispatch.');return r;};
 function attachMenu(handle,container,hwnd){
  const doc=container.ownerDocument,bindings=[],panels=new Set();resources.menuItems(handle);container.setAttribute('role','menubar');Object.assign(container.style,{display:'flex',height:'22px',background:'ButtonFace',color:'ButtonText',font:'12px Tahoma, sans-serif',position:'relative'});
  function close(){for(const p of panels)p.remove();panels.clear();}
  function button(text){const b=doc.createElement('button');b.type='button';b.textContent=label(text);Object.assign(b.style,{font:'inherit',color:'inherit',background:'ButtonFace',border:'0',padding:'2px 8px',textAlign:'left'});return b;}
  function open(menu,anchor,index){
   close();send(hwnd,0x117,menu,index);const panel=doc.createElement('div');panel.setAttribute('role','menu');Object.assign(panel.style,{position:'absolute',top:'22px',left:`${anchor.offsetLeft}px`,minWidth:'180px',maxWidth:'100%',maxHeight:`${Math.max(0,container.parentElement.clientHeight-48)}px`,overflow:'auto',zIndex:'10',display:'flex',flexDirection:'column',padding:'2px',border:'1px solid ButtonShadow',background:'ButtonFace',boxShadow:'2px 2px 3px #0005'});
   function rows(parent,items){for(const item of items){if(!item.text&&item.id===0){const hr=doc.createElement('hr');parent.appendChild(hr);continue;}const b=button(item.text);b.setAttribute('role',item.flags&8?'menuitemcheckbox':'menuitem');if(item.flags&8)b.setAttribute('aria-checked','true');b.disabled=Boolean(item.flags&3);if(item.children){b.setAttribute('aria-haspopup','menu');b.addEventListener('click',()=>{const children=doc.createElement('div');children.setAttribute('role','menu');Object.assign(children.style,{display:'flex',flexDirection:'column',paddingLeft:'12px'});send(hwnd,0x117,item.children,0);rows(children,resources.menuItems(item.children));b.replaceWith(children);});}else b.addEventListener('click',()=>{close();anchor.focus();send(hwnd,0x111,item.id,0);});parent.appendChild(b);}}
   rows(panel,resources.menuItems(menu));container.appendChild(panel);panels.add(panel);panel.querySelector('button:not(:disabled)')?.focus();
  }
  for(const [index,item]of resources.menuItems(handle).entries()){const b=button(item.text);b.setAttribute('role','menuitem');b.setAttribute('aria-haspopup','menu');b.addEventListener('click',()=>{if(item.children)open(item.children,b,index);else send(hwnd,0x111,item.id,0);});container.appendChild(b);bindings.push(b);}
  const key=event=>{if(event.key==='Escape'){close();bindings[0]?.focus();event.preventDefault();}};container.addEventListener('keydown',key);
  return{height:22,dispose(){close();container.removeEventListener('keydown',key);for(const b of bindings)b.remove();},resources};
 }
 return{attachMenu};
}
