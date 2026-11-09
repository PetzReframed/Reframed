import {createBrowserI18n} from './browser-i18n.js';
import {createUiAvailability,menuControlKey} from './ui-availability.js';
import {BROWSER_GAME_SPEED_MENU} from './browser-game-speed.js';
// Keep the original menu graph and indices intact; restrictions affect rendering
// and dispatch, including commands arriving through native accelerators.
// Port additions: File > Import From > Petz 5... (command 61100) asks the page to
// pick a .pet file through importPet(); it never reaches the native window
// procedure. toolbar.import_pet (the former page button) still restricts it.
// Petz 4... (command 61101) is a row like the original ones above it: a WM_COMMAND
// that the menu arm runs (native-application-menu-command.js).
export const BROWSER_IMPORT_PET_COMMAND=Object.freeze({id:61100,text:'Petz 5...',parent:'menu.file.import_from',alias:'toolbar.import_pet'});
export const BROWSER_IMPORT_PETZ_4_COMMAND=Object.freeze({id:61101,text:'Petz 4...',parent:'menu.file.import_from',flags:0});
export const browserImportPetKeys=()=>[menuControlKey(BROWSER_IMPORT_PET_COMMAND.parent,BROWSER_IMPORT_PET_COMMAND.text),'command.'+BROWSER_IMPORT_PET_COMMAND.id,BROWSER_IMPORT_PET_COMMAND.alias];
export const BROWSER_PLAYER_FILE_COMMANDS=Object.freeze([{kind:'save',id:61402,text:'Save Petz',key:'menu.file.save_petz',alias:'toolbar.save_pets'},{kind:'backup',id:61400,text:'Back Up...',key:'menu.file.back_up',alias:'toolbar.back_up'},{kind:'restore',id:61401,text:'Restore...',key:'menu.file.restore',alias:'toolbar.restore'}].map(Object.freeze));
export const browserPlayerFileKeys=kind=>{const row=BROWSER_PLAYER_FILE_COMMANDS.find(row=>row.kind===kind);return row?['menu.file',row.key,row.alias,'command.'+row.id]:[];};
export function createBrowserApplicationMenuPlatform(resources,{sendMessage,uiConfiguration={},importPet=null,playerFiles=null,optionsPanels=null,gameSpeed=null,helpMenu=null,onHelpMenuRequest=null,aboutHost=null,editorFiles=null,exitPaused=null,i18n=createBrowserI18n()}={}){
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
  visit(handle,'menu',true);for(const item of helpMenu?.items??[])if(item.command===id&&!policy.allowed('menu.help.'+item.key))allowed=false;return allowed;
 }
 function attachMenu(handle,container,hwnd,{nativeMenuLoop=false,editorFileMenu=false}={}){
  const doc=container.ownerDocument,bindings=[],panels=new Set();resources.menuItems(handle);owners.set(hwnd,handle);
  container.setAttribute('role','menubar');Object.assign(container.style,{display:'flex',height:'22px',background:'ButtonFace',color:'ButtonText',font:'12px Tahoma, sans-serif',position:container.style.position||'relative'});
  let inMenuLoop=false,disposed=false;
  function close(complete=true){const exiting=complete&&inMenuLoop;if(exiting)inMenuLoop=false;for(const p of panels)p.remove();panels.clear();if(exiting)send(hwnd,0x212,0,0);}
  const outside=event=>{if(!disposed&&panels.size&&![...panels,...bindings].some(node=>node.contains(event.target)))close();},blur=()=>{if(!disposed&&panels.size)close();};
  doc.addEventListener('pointerdown',outside,true);doc.addEventListener('focusin',outside,true);doc.defaultView.addEventListener('blur',blur);
  // A flex column keeps an hr's auto side margins, which shrink it to a dot in a 14px gap: it fills the row instead.
  function separator(parent){const hr=doc.createElement('hr');Object.assign(hr.style,{alignSelf:'stretch',margin:'3px 1px'});parent.appendChild(hr);}
  function button(item,row){const b=doc.createElement('button');b.type='button';b.textContent=label(item.text);b.dataset.uiControl=row.key;if(!item.children)b.dataset.uiCommand=String(item.id);b.disabled=Boolean(item.flags&3)||!row.allowed;b.setAttribute('role',item.flags&8?'menuitemcheckbox':'menuitem');if(item.flags&8)b.setAttribute('aria-checked','true');Object.assign(b.style,{font:'inherit',color:'inherit',background:'ButtonFace',border:'0',padding:'2px 8px',textAlign:'left'});return b;}
  function helpRows(parent,anchor){
   let pending=false,hasRow=false;
   for(const entry of helpMenu.items){
    if(entry.separator){if(hasRow)pending=true;continue;}
    if(entry.action==='about-host'&&!aboutHost?.available())continue;
    const key='menu.help.'+entry.key,command='command.'+entry.command;
    if(policy.hidden(key)||policy.hidden(command))continue;
    const allowed=()=>policy.allowed('menu.help')&&policy.allowed(key)&&allowsCommand(hwnd,entry.command)&&(entry.nativeCommand===undefined||allowsCommand(hwnd,entry.nativeCommand));
    if(pending){separator(parent);pending=false;}
    const item=button({text:entry.action==='licence'?i18n.t('menu.help.licence'):entry.label,id:entry.command,flags:0},{key,allowed:allowed()});item.dataset.portCommand='help-content';
    item.addEventListener('click',()=>{if(item.disabled||!allowed()||(entry.action==='about-host'&&!aboutHost?.available()))return;close();anchor.focus();if(entry.action==='about-host')aboutHost.open();else if(entry.nativeCommand!==undefined)send(hwnd,0x111,entry.nativeCommand,0);else onHelpMenuRequest?.(entry);});parent.appendChild(item);hasRow=true;
   }
  }
  function optionsRows(parent,path,anchor){
   if(path!=='menu.options'||!optionsPanels)return;
   for(const [kind,id,text] of [['sound',61200,'Sound Options...'],['debug',61201,'Debug Options...'],['cheat',61202,'Cheat Options...'],['voice',61203,'Voice Commands...'],['hosts',61204,'Hosts Options...']]){
    const key=menuControlKey(path,text),command='command.'+id;
    if(typeof optionsPanels[kind]!=='function'||policy.hidden(key)||policy.hidden(command))continue;
    const allowed=()=>policy.allowed(path)&&policy.allowed(key)&&policy.allowed(command);
    const item=button({text,id,flags:0},{key,allowed:allowed()});item.dataset.portCommand=kind+'-options';
    item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();optionsPanels[kind]();});parent.appendChild(item);
   }
  }
  function playerFileRows(parent,path,anchor){
   if(editorFileMenu||path!=='menu.file'||typeof playerFiles!=='function')return;
   const rows=BROWSER_PLAYER_FILE_COMMANDS.filter(row=>!browserPlayerFileKeys(row.kind).some(policy.hidden));if(!rows.length)return;
   if(parent.children.length)separator(parent);
   for(const row of rows){const allowed=()=>browserPlayerFileKeys(row.kind).every(policy.allowed),item=button({text:row.text,id:row.id,flags:0},{key:row.key,allowed:allowed()});item.dataset.portCommand=row.kind;
    item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();playerFiles(row.kind);});parent.appendChild(item);}
  }
  // Editor additions are presentation-only; the original menu graph stays intact.
  function editorFileRows(parent,path,anchor){
   if(!editorFileMenu||path!=='menu.file')return;
   const id=61500,key='menu.editor.file.delete',allowed=()=>policy.allowed('menu.file')&&policy.allowed(key)&&policy.allowed('command.'+id)&&editorFiles?.canDelete()===true;
   if(policy.hidden(key)||policy.hidden('command.'+id))return;
   const item=button({text:i18n.t('editor.delete'),id,flags:0},{key,allowed:allowed()});item.dataset.portCommand='delete-playscene';
   item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();send(hwnd,0x111,id,0);});parent.appendChild(item);
  }
  // Port addition: Options > Game Speed (browser-game-speed.js). Its radio rows
  // Pause, Normal, 2x and 3x (commands 61300-61303) never reach the native window
  // procedure; gameSpeed ({state, choose}) owns them and Pause is the Debug pause.
  function gameSpeedRows(parent,path,anchor){
   const {parent:speedParent,text,items}=BROWSER_GAME_SPEED_MENU,key=menuControlKey(speedParent,text);
   if(!gameSpeed||path!==speedParent||policy.hidden(key))return;
   const speeds=items.map(item=>({...item,key:menuControlKey(key,item.text),command:'command.'+item.id})).filter(row=>!policy.hidden(row.key)&&!policy.hidden(row.command));if(!speeds.length)return;
   const allowed=row=>policy.allowed(path)&&policy.allowed(key)&&(!row||policy.allowed(row.key)&&policy.allowed(row.command));
   const available=(row,s)=>allowed(row)&&(row.speed===0?s.canPause||s.paused:!s.paused||s.canResume);
   separator(parent);
   const b=button({text,children:true,flags:0,id:0},{key,allowed:allowed()});b.setAttribute('aria-haspopup','menu');b.dataset.portCommand='game-speed';
   b.addEventListener('click',()=>{if(b.disabled||!allowed())return;const children=doc.createElement('div');children.setAttribute('role','menu');Object.assign(children.style,{display:'flex',flexDirection:'column',paddingLeft:'12px'});
    const now=gameSpeed.state();
    for(const row of speeds){const current=row.speed===0?now.paused:!now.paused&&now.rate===row.speed,item=button({text:(current?'✓ ':'')+row.text,flags:0,id:row.id},{key:row.key,allowed:available(row,now)});
     item.setAttribute('role','menuitemradio');item.setAttribute('aria-checked',String(current));item.dataset.portCommand='game-speed';
     item.addEventListener('click',()=>{if(item.disabled||!available(row,gameSpeed.state()))return;close();anchor.focus();gameSpeed.choose(row.speed);});children.appendChild(item);}
    b.replaceWith(children);});
   parent.appendChild(b);
  }
  function importRow(parent,parentPath,anchor){
   const {id,text,parent:importParent}=BROWSER_IMPORT_PET_COMMAND,keys=browserImportPetKeys();
   if(typeof importPet!=='function'||parentPath!==importParent||keys.some(policy.hidden))return;
   const allowed=()=>keys.every(policy.allowed),item=button({text,flags:0,id},{key:keys[0],hidden:false,allowed:allowed()});item.dataset.portCommand='import-pet';
   item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();importPet();});parent.appendChild(item);
  }
  function open(menu,anchor,index,path){
   if(anchor.disabled||!policy.allowed(path))return;
   close(false);if(nativeMenuLoop&&!inMenuLoop){inMenuLoop=true;send(hwnd,0x211,0,0);send(hwnd,0x116,handle,0);}send(hwnd,0x117,menu,index);const panel=doc.createElement('div');panel.setAttribute('role','menu');Object.assign(panel.style,{position:'absolute',top:'22px',left:`${anchor.offsetLeft}px`,minWidth:'180px',maxWidth:'100%',maxHeight:`${Math.max(0,container.parentElement.clientHeight-48)}px`,overflow:'auto',zIndex:'10',display:'flex',flexDirection:'column',padding:'2px',border:'1px solid ButtonShadow',background:'ButtonFace',boxShadow:'2px 2px 3px #0005'});
   function rows(parent,items,parentPath){
    let pendingSeparator=false,hasRow=false;
    for(const [index,item]of(parentPath===BROWSER_IMPORT_PETZ_4_COMMAND.parent?[...items,BROWSER_IMPORT_PETZ_4_COMMAND]:items).entries()){
     if(!item.text&&item.id===0){if(hasRow)pendingSeparator=true;continue;}
     const row=state(item,parentPath);if(row.hidden)continue;
     if(pendingSeparator){separator(parent);pendingSeparator=false;}
     const b=button(item,row);hasRow=true;
     if(item.children){b.setAttribute('aria-haspopup','menu');b.addEventListener('click',()=>{if(b.disabled||!policy.allowed(row.key))return;const children=doc.createElement('div');children.setAttribute('role','menu');Object.assign(children.style,{display:'flex',flexDirection:'column',paddingLeft:'12px'});send(hwnd,0x117,item.children,index);rows(children,resources.menuItems(item.children),row.key);b.replaceWith(children);});}
     else b.addEventListener('click',()=>{if(b.disabled||!allowsCommand(hwnd,item.id))return;close();anchor.focus();if(item.id===0x4e23&&exitPaused?.(hwnd)===true)return;send(hwnd,0x111,item.id,0);});
     parent.appendChild(b);
    }
    importRow(parent,parentPath,anchor);
   }
   if(path==='menu.help'&&helpMenu)helpRows(panel,anchor);else rows(panel,resources.menuItems(menu),path);playerFileRows(panel,path,anchor);editorFileRows(panel,path,anchor);optionsRows(panel,path,anchor);gameSpeedRows(panel,path,anchor);container.appendChild(panel);panels.add(panel);panel.querySelector('button:not(:disabled)')?.focus();
  }
  for(const [index,original]of resources.menuItems(handle).entries()){
   const editorFile=editorFileMenu&&index===2&&original.children&&label(original.text)==='Save',item=editorFile?{...original,text:'File'}:original;
   const row=state(item,'menu');if(row.hidden)continue;const b=button(item,row);if(editorFile)b.textContent=i18n.t('editor.file');b.setAttribute('aria-haspopup','menu');
   b.addEventListener('click',()=>{if(b.disabled)return;if(item.children)open(item.children,b,index,row.key);else if(allowsCommand(hwnd,item.id))send(hwnd,0x111,item.id,0);});container.appendChild(b);bindings.push(b);
  }
  const key=event=>{if(event.key==='Escape'){const owned=nativeMenuLoop&&inMenuLoop;close();bindings.find(b=>!b.disabled)?.focus();event.preventDefault();if(owned)event.stopPropagation();}};container.addEventListener('keydown',key);
  return{height:22,dispose(){disposed=true;doc.removeEventListener('pointerdown',outside,true);doc.removeEventListener('focusin',outside,true);doc.defaultView.removeEventListener('blur',blur);close(false);inMenuLoop=false;owners.delete(hwnd);container.removeEventListener('keydown',key);for(const b of bindings)b.remove();},resources};
 }
 return{attachMenu,allowsCommand};
}
