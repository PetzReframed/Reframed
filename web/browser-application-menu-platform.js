import {createUiAvailability,menuControlKey} from './ui-availability.js';
// Keep the original menu graph and indices intact; restrictions affect rendering
// and dispatch, including commands arriving through native accelerators.
// Port addition: Options > Frame Rate (commands 61020/61040/61060) selects the
// presented frame rate through frameRate ({fps, set}); it never reaches the
// native window procedure and is hidden or disabled like any other command.
export const BROWSER_FRAME_RATE_COMMANDS=Object.freeze([[61020,'20 (Original)',20],[61040,'40',40],[61060,'60',60]]);
// Port addition: File > Import From > Petz 5 Pet (.pet)... (command 61100) asks
// the page to pick a .pet file through importPet(); it never reaches the native
// window procedure. toolbar.import_pet (the former page button) still restricts it.
export const BROWSER_IMPORT_PET_COMMAND=Object.freeze({id:61100,text:'Petz 5 Pet (.pet)...',parent:'menu.file.import_from',alias:'toolbar.import_pet'});
export const browserImportPetKeys=()=>[menuControlKey(BROWSER_IMPORT_PET_COMMAND.parent,BROWSER_IMPORT_PET_COMMAND.text),'command.'+BROWSER_IMPORT_PET_COMMAND.id,BROWSER_IMPORT_PET_COMMAND.alias];
export function createBrowserApplicationMenuPlatform(resources,{sendMessage,uiConfiguration={},frameRate=null,importPet=null}={}){
 if(!resources?.menuItems||typeof sendMessage!=='function')throw Error('Browser application menu requires owned resources and synchronous dispatch.');
 const policy=createUiAvailability(uiConfiguration),owners=new Map();
 const label=text=>text.replace(/&&/g,'\0').replace(/&/g,'').replace(/\0/g,'&');
 const send=(...a)=>{const r=sendMessage(...a);if(r?.then)throw Error('Browser application menu requires synchronous window dispatch.');return r;};
 function state(item,parent){const key=menuControlKey(parent,item.text),command='command.'+item.id;return{key,hidden:policy.hidden(key)||(!item.children&&policy.hidden(command)),allowed:policy.allowed(key)&&(item.children||policy.allowed(command))};}
 function allowsCommand(hwnd,id){
  if(!policy.allowed('command.'+id))return false;
  const handle=owners.get(hwnd);if(!handle)return true;
  let allowed=true;
  function visit(menu,parent,ancestors){for(const item of resources.menuItems(menu)){const row=state(item,parent),enabled=ancestors&&row.allowed;if(item.children)visit(item.children,row.key,enabled);else if(item.id===id&&!enabled)allowed=false;}}
  visit(handle,'menu',true);return allowed;
 }
 function attachMenu(handle,container,hwnd){
  const doc=container.ownerDocument,bindings=[],panels=new Set();resources.menuItems(handle);owners.set(hwnd,handle);
  container.setAttribute('role','menubar');Object.assign(container.style,{display:'flex',height:'22px',background:'ButtonFace',color:'ButtonText',font:'12px Tahoma, sans-serif',position:'relative'});
  function close(){for(const p of panels)p.remove();panels.clear();}
  function button(item,row){const b=doc.createElement('button');b.type='button';b.textContent=label(item.text);b.dataset.uiControl=row.key;if(!item.children)b.dataset.uiCommand=String(item.id);b.disabled=Boolean(item.flags&3)||!row.allowed;b.setAttribute('role',item.flags&8?'menuitemcheckbox':'menuitem');if(item.flags&8)b.setAttribute('aria-checked','true');Object.assign(b.style,{font:'inherit',color:'inherit',background:'ButtonFace',border:'0',padding:'2px 8px',textAlign:'left'});return b;}
  function frameRateRows(parent,parentPath,anchor){
   const key=parentPath+'.frame_rate';if(!frameRate||parentPath!=='menu.options'||policy.hidden(key))return;
   const commands=BROWSER_FRAME_RATE_COMMANDS.filter(([id])=>!policy.hidden('command.'+id));if(!commands.length)return;
   parent.appendChild(doc.createElement('hr'));
   const b=button({text:'Frame Rate',children:true,flags:0,id:0},{key,hidden:false,allowed:policy.allowed(key)});b.setAttribute('aria-haspopup','menu');
   b.addEventListener('click',()=>{if(b.disabled||!policy.allowed(key))return;const children=doc.createElement('div');children.setAttribute('role','menu');Object.assign(children.style,{display:'flex',flexDirection:'column',paddingLeft:'12px'});
    for(const [id,text,fps] of commands){const command='command.'+id,current=frameRate.fps===fps,item=button({text:(current?'✓ ':'')+text,flags:0,id},{key:key+'.'+fps,hidden:false,allowed:policy.allowed(command)});
     item.setAttribute('role','menuitemradio');item.setAttribute('aria-checked',String(current));item.dataset.portCommand='frame-rate';
     item.addEventListener('click',()=>{if(item.disabled||!policy.allowed(command))return;close();anchor.focus();frameRate.set(fps);});children.appendChild(item);}
    b.replaceWith(children);});
   parent.appendChild(b);
  }
  function importRow(parent,parentPath,anchor){
   const {id,text,parent:importParent}=BROWSER_IMPORT_PET_COMMAND,keys=browserImportPetKeys();
   if(typeof importPet!=='function'||parentPath!==importParent||keys.some(policy.hidden))return;
   const allowed=()=>keys.every(policy.allowed),item=button({text,flags:0,id},{key:keys[0],hidden:false,allowed:allowed()});item.dataset.portCommand='import-pet';parent.appendChild(doc.createElement('hr'));
   item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();importPet();});parent.appendChild(item);
  }
  function open(menu,anchor,index,path){
   if(anchor.disabled||!policy.allowed(path))return;
   close();send(hwnd,0x117,menu,index);const panel=doc.createElement('div');panel.setAttribute('role','menu');Object.assign(panel.style,{position:'absolute',top:'22px',left:`${anchor.offsetLeft}px`,minWidth:'180px',maxWidth:'100%',maxHeight:`${Math.max(0,container.parentElement.clientHeight-48)}px`,overflow:'auto',zIndex:'10',display:'flex',flexDirection:'column',padding:'2px',border:'1px solid ButtonShadow',background:'ButtonFace',boxShadow:'2px 2px 3px #0005'});
   function rows(parent,items,parentPath){
    let pendingSeparator=false,hasRow=false;
    for(const [index,item]of items.entries()){
     if(!item.text&&item.id===0){if(hasRow)pendingSeparator=true;continue;}
     const row=state(item,parentPath);if(row.hidden)continue;
     if(pendingSeparator){parent.appendChild(doc.createElement('hr'));pendingSeparator=false;}
     const b=button(item,row);hasRow=true;
     if(item.children){b.setAttribute('aria-haspopup','menu');b.addEventListener('click',()=>{if(b.disabled||!policy.allowed(row.key))return;const children=doc.createElement('div');children.setAttribute('role','menu');Object.assign(children.style,{display:'flex',flexDirection:'column',paddingLeft:'12px'});send(hwnd,0x117,item.children,index);rows(children,resources.menuItems(item.children),row.key);b.replaceWith(children);});}
     else b.addEventListener('click',()=>{if(b.disabled||!allowsCommand(hwnd,item.id))return;close();anchor.focus();send(hwnd,0x111,item.id,0);});
     parent.appendChild(b);
    }
    importRow(parent,parentPath,anchor);
   }
   rows(panel,resources.menuItems(menu),path);frameRateRows(panel,path,anchor);container.appendChild(panel);panels.add(panel);panel.querySelector('button:not(:disabled)')?.focus();
  }
  for(const [index,item]of resources.menuItems(handle).entries()){
   const row=state(item,'menu');if(row.hidden)continue;const b=button(item,row);b.setAttribute('aria-haspopup','menu');
   b.addEventListener('click',()=>{if(b.disabled)return;if(item.children)open(item.children,b,index,row.key);else if(allowsCommand(hwnd,item.id))send(hwnd,0x111,item.id,0);});container.appendChild(b);bindings.push(b);
  }
  const key=event=>{if(event.key==='Escape'){close();bindings.find(b=>!b.disabled)?.focus();event.preventDefault();}};container.addEventListener('keydown',key);
  return{height:22,dispose(){close();owners.delete(hwnd);container.removeEventListener('keydown',key);for(const b of bindings)b.remove();},resources};
 }
 return{attachMenu,allowsCommand};
}
