import {presentBrowserMenubar,presentBrowserMenuItem,presentBrowserMenuPanel,bindBrowserMenuDismissal} from './browser-menubar.js';
import {createBrowserI18n} from './browser-i18n.js';
import {createUiAvailability,menuControlKey} from './ui-availability.js';
const petzWebLinks=new Map([
 [20044,{text:'Reframed',url:'https://reframed.petzonline.party'}],
 [20047,{text:'GitHub',url:'https://github.com/PetzReframed/Reframed'}],
 [20048,{text:'Discord',url:'https://discord.com/invite/6YS8SAqZsV'}],
]);
// The Web menu's rows (menu.web: the original's commands 20044, 20047 and 20048), each with the name and address of the
// port's link it shows (rows below). Oddballz's bar has the same Web menu, made of these rows.
export const BROWSER_WEB_LINKS=Object.freeze([...petzWebLinks].map(([id,link])=>Object.freeze({id,...link})));
// Keep the original menu graph and indices intact; restrictions affect rendering
// and dispatch, including commands arriving through native accelerators.
// Port additions: File > Import From > Petz 5... (command 61100) asks the page to
// pick a .pet file through importPet(); it never reaches the native window
// procedure. toolbar.import_pet (the former page button) still restricts it.
// Petz 4... (command 61101) is a row like the original ones above it: a WM_COMMAND
// that the menu arm runs (native-application-menu-command.js).
// File > Import From itself is in the menu only where File Manager cannot be opened
// (BROWSER_LOCAL_FILES_COMMAND): its Petz folder imports pets, with these same imports.
export const BROWSER_IMPORT_PET_COMMAND=Object.freeze({id:61100,text:'Petz 5...',parent:'menu.file.import_from',alias:'toolbar.import_pet'});
export const BROWSER_IMPORT_PETZ_4_COMMAND=Object.freeze({id:61101,text:'Petz 4...',parent:'menu.file.import_from',flags:0});
export const browserImportPetKeys=()=>[menuControlKey(BROWSER_IMPORT_PET_COMMAND.parent,BROWSER_IMPORT_PET_COMMAND.text),'command.'+BROWSER_IMPORT_PET_COMMAND.id,BROWSER_IMPORT_PET_COMMAND.alias];
// File > Import From's rows by the game each imports, in the menu's order (the original's Dogz 1.0... to Petz 3...,
// then the port's Petz 4... and Petz 5...); browserImportFromKeys(version): the control keys that restrict that import
// wherever it is offered (the row's key, which its submenu's restriction covers, its command, and for Petz 5 the
// former page button). File > File Manager' Petz folder runs the same imports under the same keys.
export const BROWSER_IMPORT_FROM=Object.freeze({key:BROWSER_IMPORT_PET_COMMAND.parent,rows:Object.freeze([['dogz1',0x4e44,'Dogz 1.0...'],['catz1',0x4e45,'Catz 1.0...'],['petz2',0x4e46,'Petz II...'],['petz3',0x4e47,'Petz 3...'],['petz4',BROWSER_IMPORT_PETZ_4_COMMAND.id,BROWSER_IMPORT_PETZ_4_COMMAND.text],['petz5',BROWSER_IMPORT_PET_COMMAND.id,BROWSER_IMPORT_PET_COMMAND.text]].map(([version,id,text])=>Object.freeze({version,id,text})))});
export const browserImportFromKeys=version=>{const row=BROWSER_IMPORT_FROM.rows.find(r=>r.version===version);return row?[menuControlKey(BROWSER_IMPORT_FROM.key,row.text),'command.'+row.id,...(version==='petz5'?[BROWSER_IMPORT_PET_COMMAND.alias]:[])]:[];};
export const BROWSER_PLAYER_FILE_COMMANDS=Object.freeze([{kind:'save',id:61402,text:'Save Petz',key:'menu.file.save_petz',alias:'toolbar.save_pets'},{kind:'backup',id:61400,text:'Back Up...',key:'menu.file.back_up',alias:'toolbar.back_up'},{kind:'restore',id:61401,text:'Restore...',key:'menu.file.restore',alias:'toolbar.restore'}].map(Object.freeze));
// Port addition: File > File Manager... (command 61403, browser-local-files-panel.js); it asks the page for its window
// through optionsPanels.localFiles and never reaches the window procedure. Its Skinz folder chooses the Case's skin
// (the original's Select Skinz command, sent by the game with the file already chosen), so the row takes the place
// of File > Select Skinz... (20114). Select Skinz... stays in the menu only where File Manager cannot be opened: the
// page gives no window, or a deployment hides or disables File Manager, which would otherwise leave no way to choose
// a skin. A deployment's restriction of Select Skinz (browserSelectSkinzKeys) also restricts the window's choice.
// File > Import From follows the same rule: its Petz folder imports pets (browserImportFromKeys restricts each game's
// import there too), so the submenu is in the menu only where File Manager cannot be opened. That folder's Delete,
// which was Cheat Options' Delete pet..., keeps that button's key (BROWSER_LOCAL_PET_DELETE_KEY).
export const BROWSER_LOCAL_PET_DELETE_KEY='menu.options.cheat_options.delete_pet';
export const BROWSER_LOCAL_FILES_COMMAND=Object.freeze({id:61403,text:'File Manager...',parent:'menu.file',after:20114});
// Port addition: File > Picture Gallery... (command 61404, browser-picture-gallery-panel.js), right under File Manager...;
// it asks the page for its window through optionsPanels.pictureGallery and never reaches the window procedure.
export const BROWSER_PICTURE_GALLERY_COMMAND=Object.freeze({id:61404,text:'Picture Gallery...',parent:'menu.file'});
export const browserPictureGalleryKeys=()=>[BROWSER_PICTURE_GALLERY_COMMAND.parent,menuControlKey(BROWSER_PICTURE_GALLERY_COMMAND.parent,BROWSER_PICTURE_GALLERY_COMMAND.text),'command.'+BROWSER_PICTURE_GALLERY_COMMAND.id];
// Tools is a page menu on the main bar. It appears when at least one tool is available.
// Breed replaces the Love and Make pregnant buttons. Only their exact keys restrict Breed.
export const BROWSER_BREED_COMMAND=Object.freeze({id:61208,text:'Breed...',parent:'menu.tools',earlier:Object.freeze(['menu.options.cheat_options.love','menu.options.cheat_options.make_pregnant'])});
export const browserBreedKeys=()=>[BROWSER_BREED_COMMAND.parent,menuControlKey(BROWSER_BREED_COMMAND.parent,BROWSER_BREED_COMMAND.text),'command.'+BROWSER_BREED_COMMAND.id];
// policy: createUiAvailability(configuration). {hidden, allowed} of Breed... for that deployment.
export function browserBreedState(policy,configuration={}){
 const named=list=>BROWSER_BREED_COMMAND.earlier.some(key=>(configuration[list]??[]).includes(key)),keys=browserBreedKeys(),hidden=keys.some(policy.hidden)||named('hidden');
 return{hidden,allowed:!hidden&&keys.every(policy.allowed)&&!named('disabled')};
}
// Pet Manager uses the existing pet actions. Preserve restrictions on their former window.
export const BROWSER_PET_MANAGER_COMMAND=Object.freeze({id:61230,text:'Pet Manager...',parent:'menu.tools'});
export function browserPetManagerState(policy){
 const {parent,text,id}=BROWSER_PET_MANAGER_COMMAND;
 const keys=[menuControlKey(parent,text),'command.'+id,'menu.options.cheat_options','command.61202'];
 return{hidden:keys.some(policy.hidden),allowed:keys.every(policy.allowed)};
}
// Toy Case keeps the former Cheat Options command and deployment restrictions.
export const BROWSER_TOY_CASE_COMMAND=Object.freeze({id:61202,text:'Toy Case...',parent:'menu.tools'});
export function browserToyCaseState(policy){
 const {parent,text,id}=BROWSER_TOY_CASE_COMMAND;
 const keys=[menuControlKey(parent,text),'command.'+id,'menu.options.cheat_options'];
 return{hidden:keys.some(policy.hidden),allowed:keys.every(policy.allowed)};
}
// Keep the original command text for the menu.tools.editor deployment key. The catalog supplies the visible label.
// Port addition: Tools > Basic Petz Editor... (command 61209, petz/browser-pet-editor-panel.js), the pet editor's
// chooser, which the row asks the page for through optionsPanels.editor. The editor opens on the game's save (File >
// Save Petz, petz/browser-pet-editor-session.js), so a deployment that disables that save disables the row too.
export const BROWSER_PET_EDITOR_COMMAND=Object.freeze({id:61209,text:'Editor...',parent:'menu.tools'});
export const browserPetEditorKeys=()=>[BROWSER_PET_EDITOR_COMMAND.parent,menuControlKey(BROWSER_PET_EDITOR_COMMAND.parent,BROWSER_PET_EDITOR_COMMAND.text),'command.'+BROWSER_PET_EDITOR_COMMAND.id];
export function browserPetEditorState(policy){
 const keys=browserPetEditorKeys(),hidden=keys.some(policy.hidden);
 return{hidden,allowed:!hidden&&[...keys,...browserPlayerFileKeys('save')].every(policy.allowed)};
}
// Port addition: a Scene menu after Tools on the main window's bar, with the settings of the room the game is in. Like
// Tools it is the port's own and has no native menu behind it. The game gives it through sceneMenu: rows() answers the
// room's settings, each {kind, checked, toggle()} with kind one of BROWSER_SCENE_ROWS, and subscribe(listener) tells when
// that list changes. Effect rows give a selection and select(mode). Room Items opens a dialog for the current room.
// An empty menu is greyed out. A game that gives no sceneMenu (Oddballz) has no Scene menu.
// - mouse-holes, Mouse Holes Closed (command 61220): the original's option, which was a box of General Options; in a
//   room with mouse holes.
// - ants, Disable Ants (61221): in the room the ants visit.
// - cockroaches, Disable Cockroaches (61222): in the room that has cockroaches.
// - leaking-faucet, Disable Leaking Faucet (61223): in either Kitchen. Keep its text key stable for deployment rules.
// - refrigerator-hum, Disable Refrigerator Hum (61231): in either Kitchen.
// - mosquito, Disable Mosquito (61224): in the South Seas, the room that can have the Mosquito.
// - ship, Disable Ship (61225): in the South Seas, the room the pirate ship sails into.
// - outdoor-noises, Disable Outdoor Noises (61232): in outdoor rooms and rooms with outdoor window ambience.
export const BROWSER_SCENE_MENU='menu.scene';
export const BROWSER_SCENE_ROWS=Object.freeze([{kind:'mouse-holes',id:61220,text:'Mouse Holes Closed',caption:'menu.scene.mouseHoles'},{kind:'ants',id:61221,text:'Disable Ants',caption:'menu.scene.disableAnts'},{kind:'cockroaches',id:61222,text:'Disable Cockroaches',caption:'menu.scene.disableCockroaches'},{kind:'leaking-faucet',id:61223,text:'Leaking Faucet',caption:'menu.scene.leakingFaucet'},{kind:'refrigerator-hum',id:61231,text:'Disable Refrigerator Hum',caption:'menu.scene.disableRefrigeratorHum'},{kind:'mosquito',id:61224,text:'Disable Mosquito',caption:'menu.scene.disableMosquito'},{kind:'ship',id:61225,text:'Disable Ship',caption:'menu.scene.disableShip'},{kind:'waves',id:61226,text:'Disable Waves',caption:'menu.scene.disableWaves'},{kind:'outdoor-noises',id:61232,text:'Disable Outdoor Noises',caption:'menu.scene.disableOutdoorNoises'},
 {kind:'weather',id:61227,text:'Weather Effects',caption:'menu.scene.weather',choices:Object.freeze(['default','enabled','disabled'])},
 {kind:'lighting',id:61228,text:'Day-Night Effects',caption:'menu.scene.lighting',choices:Object.freeze(['default','compressed','real-time','night','day'])},
 {kind:'room-items',id:61229,text:'Room Items',caption:'menu.scene.roomItems'}].map(Object.freeze));
export const browserSceneRowKeys=kind=>{
 const row=BROWSER_SCENE_ROWS.find(row=>row.kind===kind);if(!row)return [];
 const keys=[BROWSER_SCENE_MENU,menuControlKey(BROWSER_SCENE_MENU,row.text),'command.'+row.id];
 // Keep existing restrictions on Bring when the command moves to Scene.
 if(kind==='room-items')keys.push('menu.options.cheat_options.room_item','menu.options.cheat_options','command.61202');
 return keys;
};
export const browserSelectSkinzKeys=()=>[BROWSER_LOCAL_FILES_COMMAND.parent,BROWSER_LOCAL_FILES_COMMAND.parent+'.select_skinz','command.'+BROWSER_LOCAL_FILES_COMMAND.after];
export const browserLocalFilesKeys=()=>[BROWSER_LOCAL_FILES_COMMAND.parent,'menu.file.local_files','command.'+BROWSER_LOCAL_FILES_COMMAND.id];
export const browserPlayerFileCaption=(kind,t)=>t('action.'+kind)+(kind==='save'?'':'...');
export const browserPlayerFileKeys=kind=>{const row=BROWSER_PLAYER_FILE_COMMANDS.find(row=>row.kind===kind);return row?['menu.file',row.key,row.alias,'command.'+row.id]:[];};
// Port additions: two icons (browser-back-up-now.js) end the main window's menu bar (attachMenu's main), side by side at
// its right end. The download icon makes the backup of File > Back Up... and downloads it (Back up now); the save icon
// right of it (a floppy disk) runs File > Save Petz. Each asks the page through playerFiles ('back-up-now', 'save-now');
// the page keeps their state and look. Each icon's own key restricts it together with every key of its File action. The
// save icon takes the place of File > Save Petz, so that row is in a File menu only where its bar has no save icon a press
// can use (a deployment hides or disables the icon, or the bar is not the main window's), which keeps one way to save.
// A game that gives backUpNow ({label, press()}) instead of playerFiles (Oddballz, whose File menu has Back Up... of its
// own and which saves by itself) has the download icon alone, its tooltip the catalogue's label, and a press is press().
// The full screen icon (port addition): the game's page fills the screen, and leaves it again, where the browser lets a
// page do that (not on an iPhone). It sits after the save icon in the menu bar, and in the touch bar's line in phone mode.
export const BROWSER_FULL_SCREEN=Object.freeze({kind:'full-screen',key:'menu.full_screen'});
export const browserFullScreenAvailable=doc=>doc?.fullscreenEnabled===true&&typeof doc.documentElement?.requestFullscreen==='function';
export function toggleBrowserFullScreen(doc){return Promise.resolve(doc.fullscreenElement?doc.exitFullscreen():doc.documentElement.requestFullscreen({navigationUI:'hide'})).catch(()=>{});}
export const BROWSER_SAVE_NOW=Object.freeze({kind:'save-now',key:'menu.save_now'});
export const browserSaveNowKeys=()=>[...browserPlayerFileKeys('save'),BROWSER_SAVE_NOW.key];
export const BROWSER_BACK_UP_NOW=Object.freeze({kind:'back-up-now',key:'menu.back_up_now'});
export const browserBackUpNowKeys=()=>[...browserPlayerFileKeys('backup'),BROWSER_BACK_UP_NOW.key];
const onlineKeys=['menu.online','menu.online.online_options','command.61210'];
// The page's menu before Run and after Close. Its rows are File Manager (when the page gives localFiles: a player whose files
// keep the game from starting deletes or switches them off there), the Picture Gallery, Back Up and Restore, and Online
// Options. Nothing a row does may stop the page: each action is guarded, and a throw or a rejected promise goes to onError
// (the page's calm window for an error it recovered from) while the menu stays usable.
export function attachBrowserIdleFileMenu(container,{i18n,uiConfiguration,playerFiles,pictureGallery,online,localFiles=null,onError=()=>{}}){
 const report=reason=>{try{onError(reason);}catch{}};
 const guard=action=>typeof action==='function'?(...args)=>{try{const result=action(...args);return result&&typeof result.then==='function'?Promise.resolve(result).catch(reason=>{report(reason);return null;}):result;}catch(reason){report(reason);return null;}}:action;
 const root={},file={},options={},web={};
 const policy=createUiAvailability(uiConfiguration);
 const headers=[{text:'File',displayText:i18n.t('menu.file.title'),children:file,flags:0}];
 if(typeof online==='function'&&![...onlineKeys,'menu.options.online_options'].some(policy.hidden))headers.push({text:'Options',displayText:i18n.t('menu.options.title'),children:options,flags:0});
 if(!policy.hidden('menu.web'))headers.push({text:'Web',displayText:'Web',children:web,flags:0});
 const resources={menuItems:handle=>handle===root?headers:handle===web?BROWSER_WEB_LINKS.map(({id,text})=>({text,id,flags:0})):[]};
 const hidden=[...(uiConfiguration.hidden??[]),'menu.file.save_petz',...(typeof localFiles==='function'?[]:['menu.file.local_files'])];
 const menus=createBrowserApplicationMenuPlatform(resources,{i18n,uiConfiguration:{...uiConfiguration,hidden},
  sendMessage:()=>0,playerFiles:guard(playerFiles),optionsPanels:{pictureGallery:guard(pictureGallery),online:guard(online),localFiles:guard(localFiles)}});
 return menus.attachMenu(root,container,root,{idle:true});
}
const nativeMenuLabels=[
 ['0','menu',null,'&File','popup.0'],['1','menu',null,'&Options','popup.1'],['3','menu',null,'&Help','popup.3'],
 ['0.1','menu.file',null,'Import From','popup.0.1'],['0.2','menu.file',20114,'Select Skinz...','command.20114'],
 ['0.1.0','menu.file.import_from',20036,'Dogz 1.0...','command.20036'],
 ['0.1.1','menu.file.import_from',20037,'Catz 1.0...','command.20037'],
 ['0.1.2','menu.file.import_from',20038,'Petz II...','command.20038'],
 ['0.1.3','menu.file.import_from',20039,'Petz 3...','command.20039'],
 ['0.3','menu.file',20003,'E&xit','command.20003'],['1.0','menu.options',20010,'&General Options...','command.20010'],
 ['1.3','menu.options',20014,'&Cleanup','command.20014'],
];
export function createBrowserApplicationMenuPlatform(resources,{sendMessage,uiConfiguration={},importPet=null,playerFiles=null,backUpNow=null,optionsPanels=null,sceneMenu=null,helpMenu=null,onHelpMenuRequest=null,onCheckForUpdates=uiConfiguration.desktopBuild===true?onHelpMenuRequest:null,aboutHost=null,editorFiles=null,exitPaused=null,i18n=createBrowserI18n()}={}){
 if(!resources?.menuItems||typeof sendMessage!=='function')throw Error('Browser application menu requires owned resources and synchronous dispatch.');
 const policy=createUiAvailability(uiConfiguration),owners=new Map();
 const label=text=>text.replace(/&&/g,'\0').replace(/&/g,'').replace(/\0/g,'&');
 const send=(...a)=>{const r=sendMessage(...a);if(r?.then)throw Error('Browser application menu requires synchronous window dispatch.');return r;};
 function state(item,parent){const key=menuControlKey(parent,item.text),command='command.'+item.id;return{key,hidden:policy.hidden(key)||(!item.children&&policy.hidden(command)),allowed:policy.allowed(key)&&(item.children||policy.allowed(command))};}
 function allowsCommand(hwnd,id){
  if(!policy.allowed('command.'+id))return false;
  if(uiConfiguration.roomSet==='restored'&&(id===20045||id===20046)&&!['menu.options','menu.options.cleanup','command.20014'].every(policy.allowed))return false;
  if(id===61212&&!['menu.options','menu.options.put_all_petz_away'].every(policy.allowed))return false;
  const handle=owners.get(hwnd);if(!handle)return true;
  let allowed=true;
  function visit(menu,parent,ancestors){for(const item of resources.menuItems(menu)){const row=state(item,parent),enabled=ancestors&&row.allowed;if(item.children)visit(item.children,row.key,enabled);else if(item.id===id&&!enabled)allowed=false;}}
  visit(handle,'menu',true);for(const item of helpMenu?.items??[])if(item.command===id&&!policy.allowed('menu.help.'+item.key))allowed=false;return allowed;
 }
 // originalOrder (Oddballz's bar): the Options menu keeps its resource's rows and separators as they are (no organizeOptions).
 function attachMenu(handle,container,hwnd,{nativeMenuLoop=false,editorFileMenu=false,main=false,idle=false,originalOrder=false}={}){
  const doc=container.ownerDocument,bindings=[],panels=new Set(),headers=[];
  // Resolve visible header text before taking ownership or changing the DOM;
  // a catalog failure must not leave a partially attached menu behind.
  for(const [index,original]of resources.menuItems(handle).entries()){
   const editorFile=editorFileMenu&&index===2&&original.children&&label(original.text)==='Save',item=editorFile?{...original,text:'File'}:original,row=state(item,'menu');
   if(!row.hidden)headers.push({index,item,row,text:editorFile?i18n.t('editor.file'):item.displayText??label(nativeLabel(item,{menu:handle,index,parentPath:'menu'}))});
  }
  const breedRow=typeof optionsPanels?.breed==='function'&&!browserBreedState(policy,uiConfiguration).hidden;
  const managerRow=typeof optionsPanels?.petManager==='function'&&!browserPetManagerState(policy).hidden;
  const toyCaseRow=typeof optionsPanels?.cheat==='function'&&!browserToyCaseState(policy).hidden;
  const editorRow=typeof optionsPanels?.editor==='function'&&!browserPetEditorState(policy).hidden;
  const toolsText=main&&(breedRow||managerRow||toyCaseRow||editorRow)?i18n.t('menu.tools.title'):null;
  // The Scene menu (BROWSER_SCENE_ROWS): on the main bar, where the game gives its rows and a deployment does not hide it.
  // sceneRows(): the rows of the room the game is in now, without those a deployment hides.
  const sceneText=main&&typeof sceneMenu?.rows==='function'&&!policy.hidden(BROWSER_SCENE_MENU)?i18n.t('menu.scene.title'):null;
  const sceneRows=()=>sceneMenu.rows().flatMap(row=>{const known=BROWSER_SCENE_ROWS.find(known=>known.kind===row.kind);return known&&!browserSceneRowKeys(row.kind).some(policy.hidden)?[{...row,...known}]:[];});
  owners.set(hwnd,handle);
  presentBrowserMenubar(container);container.style.position||='relative';
  let inMenuLoop=false,disposed=false;
  function close(complete=true){const exiting=complete&&inMenuLoop;if(exiting)inMenuLoop=false;for(const p of panels)p.remove();panels.clear();if(exiting)send(hwnd,0x212,0,0);}
  const stopDismissal=bindBrowserMenuDismissal(doc,{isOpen:()=>!disposed&&panels.size,contains:target=>[...panels,...bindings].some(node=>node.contains(target)),dismiss:()=>close()});
  // A flex column keeps an hr's auto side margins, which shrink it to a dot in a 14px gap: it fills the row instead.
  function separator(parent){const hr=doc.createElement('hr');Object.assign(hr.style,{alignSelf:'stretch',margin:'3px 1px'});parent.appendChild(hr);}
  // Only pristine resource120 rows receive catalog text. Native labels continue
  // to define availability, commands, grouping and readback; authored Help and
  // dynamic/owner-drawn menus never enter this display-only lookup.
  function nativeLabel(item,context){
   if(!context)return item.text;
   const source=resources.menuItemResource?.(context.menu,context.index);
   if(!source||source.module!==resources.module||source.root!==handle||source.resourceType!==4||source.id!==120||source.original!==item.text||source.commandId!==item.id||source.popup!==Boolean(item.children)||(item.flags&0x900))return item.text;
   const sourcePath=source.path.join('.');
   const found=nativeMenuLabels.find(([path,parent,id,text])=>path===sourcePath&&parent===context.parentPath&&id===item.id&&text===item.text);
   return found?i18n.t('native.main.menu.120.'+found[4]):item.text;
  }
  function button(item,row,context=null){const b=doc.createElement('button');b.type='button';b.textContent=item.displayText??label(nativeLabel(item,context));b.dataset.uiControl=row.key;if(!item.children)b.dataset.uiCommand=String(item.id);b.disabled=Boolean(item.flags&3)||!row.allowed;presentBrowserMenuItem(b,item.flags&8?'menuitemcheckbox':'menuitem');if(item.flags&8)b.setAttribute('aria-checked','true');return b;}
  function helpRows(parent,anchor){
   let pending=false,hasRow=false;
   for(const entry of helpMenu.items){
    if(entry.separator){if(hasRow)pending=true;continue;}
    if(entry.action==='about-host'&&!aboutHost?.available())continue;
    const key='menu.help.'+entry.key,command='command.'+entry.command;
    if(policy.hidden(key)||policy.hidden(command))continue;
    const allowed=()=>policy.allowed('menu.help')&&policy.allowed(key)&&allowsCommand(hwnd,entry.command)&&(entry.nativeCommand===undefined||allowsCommand(hwnd,entry.nativeCommand));
    if(pending){separator(parent);pending=false;}
    const caption=entry.action==='licence'&&entry.label==='Licence...'?i18n.t('menu.help.licence'):entry.label;
    const item=button({displayText:caption,id:entry.command,flags:0},{key,allowed:allowed()});item.dataset.portCommand='help-content';
    item.addEventListener('click',()=>{if(item.disabled||!allowed()||(entry.action==='about-host'&&!aboutHost?.available()))return;close();anchor.focus();if(entry.action==='about-host')aboutHost.open();else if(entry.nativeCommand!==undefined)send(hwnd,0x111,entry.nativeCommand,0);else onHelpMenuRequest?.(entry);});parent.appendChild(item);hasRow=true;
   }
  }
  function optionsRows(parent,path,anchor){
   if(path!=='menu.options'||!optionsPanels)return;
   for(const [kind,id,text] of [['sound',61200,'Sound Options...'],['keybind',61206,'Keybind Options...'],['debug',61201,'Debug Options...'],['voice',61203,'Voice Commands...'],['hosts',61204,'Hosts Options...'],['behavior',61207,'Behavior Options...'],['mutation',61211,'Mutation Options...'],['hex',61214,'Hex Options...'],['mods',61205,'Mods...'],['online',61210,'Online Options...']]){
    const key=menuControlKey(path,text),command='command.'+id;
    if(kind==='online'&&(originalOrder||editorFileMenu))continue;
    const keys=kind==='online'?[path,key,...onlineKeys]:[path,key,command];
    if(typeof optionsPanels[kind]!=='function'||keys.some(policy.hidden))continue;
    const allowed=()=>keys.every(policy.allowed);
    const item=button({displayText:i18n.t(kind==='online'?'online.command':kind==='keybind'?'keybinds.menu':'menu.options.'+kind),id,flags:0},{key,allowed:allowed()});item.dataset.portCommand=kind+'-options';
    item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();optionsPanels[kind]();});parent.appendChild(item);
   }
  }
  function toolsRows(parent,anchor){
   for(const [shown,{id,parent:toolsMenu,text},state,kind,caption]of [[breedRow,BROWSER_BREED_COMMAND,()=>browserBreedState(policy,uiConfiguration),'breed','menu.tools.breed'],
    [managerRow,BROWSER_PET_MANAGER_COMMAND,()=>browserPetManagerState(policy),'petManager','menu.tools.petManager'],
    [toyCaseRow,BROWSER_TOY_CASE_COMMAND,()=>browserToyCaseState(policy),'cheat','menu.tools.toyCase'],
    [editorRow,BROWSER_PET_EDITOR_COMMAND,()=>browserPetEditorState(policy),'editor','menu.tools.editor'],
    [editorRow&&uiConfiguration?.desktopBuild&&uiConfiguration.desktopAssetEditor&&typeof optionsPanels.assetEditor==='function',
     {id:61219,parent:'menu.tools',text:'AI Asset Editor...'},()=>browserPetEditorState(policy),'assetEditor','menu.tools.assetEditor']]){
    if(!shown||state().hidden)continue;
    const item=button({displayText:i18n.t(caption),id,flags:0},{key:menuControlKey(toolsMenu,text),allowed:state().allowed});item.dataset.portCommand=kind;
    item.addEventListener('click',()=>{if(item.disabled||!state().allowed)return;close();anchor.focus();optionsPanels[kind]();});parent.appendChild(item);
   }
  }
  // A Scene row is a check box: its tick stands in the gutter left of its name (the page's rule for a ticked
  // data-port-command "scene-" row, shared/browser-game-page.js). A click turns over the setting the room has then.
  function sceneMark(item,checked,role){
   item.setAttribute('role',role);item.setAttribute('aria-checked',String(checked));
   Object.assign(item.style,{position:'relative',paddingLeft:'22px'});
   if(checked){const tick=doc.createElement('span');tick.textContent='\u2713';tick.setAttribute('aria-hidden','true');Object.assign(tick.style,{position:'absolute',left:'7px'});item.appendChild(tick);}
  }
  function sceneMenuRows(parent,anchor){
   let side=null,opener=null;
   // Reserve both columns before hover so the submenu cannot cover its opener.
   const sideWidth=Math.min(150,Math.floor(container.clientWidth*.45));
   const rows=sceneRows();
   if(rows.some(row=>row.choices)){
    const width=Math.min(180,container.clientWidth-sideWidth);
    const left=anchor.offsetLeft>=sideWidth?anchor.offsetLeft:Math.min(anchor.offsetLeft,container.clientWidth-width-sideWidth);
    Object.assign(parent.style,{minWidth:'0',width:width+'px',left:left+'px',boxSizing:'border-box'});
   }
   function hideSide(){
    if(!side)return;
    panels.delete(side);side.remove();opener.setAttribute('aria-expanded','false');opener=side=null;
   }
   function alignSide(){
    if(side)side.style.top=Math.max(22,Math.min(parent.offsetTop+opener.offsetTop-parent.scrollTop,container.parentElement.clientHeight-26-side.offsetHeight))+'px';
   }
   parent.addEventListener('scroll',alignSide);
   for(const {kind,id,caption,checked,choices,room}of rows){
    const keys=browserSceneRowKeys(kind),allowed=()=>keys.every(policy.allowed),item=button({displayText:i18n.t(caption),id,flags:0},{key:keys[1],allowed:allowed()});
    item.dataset.portCommand='scene-'+kind;parent.appendChild(item);
    const current=()=>sceneRows().find(row=>row.kind===kind&&row.room===room);
    if(!choices){
     const dialog=kind==='room-items';
     if(dialog){item.style.paddingLeft='22px';item.setAttribute('aria-haspopup','dialog');}
     else sceneMark(item,checked===true,'menuitemcheckbox');
     item.addEventListener('pointerenter',hideSide);
     item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();if(dialog)current()?.open();else current()?.toggle();});
     continue;
    }
    item.setAttribute('aria-haspopup','menu');item.setAttribute('aria-expanded','false');
    Object.assign(item.style,{paddingLeft:'22px',paddingRight:'20px',position:'relative'});
    const arrow=doc.createElement('span');arrow.textContent='\u25b8';arrow.setAttribute('aria-hidden','true');Object.assign(arrow.style,{position:'absolute',right:'6px'});item.appendChild(arrow);
    function showSide(focus){
     if(opener===item){if(focus)side.querySelector('[aria-checked=true]')?.focus();return;}
     hideSide();
     const row=current();if(!row||item.disabled||!allowed())return;
     opener=item;item.setAttribute('aria-expanded','true');
     side=doc.createElement('div');presentBrowserMenuPanel(side);side.setAttribute('aria-label',i18n.t(caption));
     Object.assign(side.style,{position:'absolute',width:sideWidth+'px',boxSizing:'border-box',maxHeight:parent.style.maxHeight,zIndex:'11'});
     const manualKey='menu.options.cheat_options.room_weather';
     function addChoices(group,manual){
      for(const mode of group.choices){
       const label=i18n.t((manual?'cheats.weather.':'menu.scene.effect.')+mode);
       const option=button({displayText:label,id,flags:0},{key:keys[1],allowed:(!manual||policy.allowed(manualKey))&&!group.disabled?.(mode)});
       sceneMark(option,group.selected===mode,'menuitemradio');
       option.addEventListener('click',()=>{
        if(option.disabled||!allowed()||(manual&&!policy.allowed(manualKey)))return;
        const live=current(),target=manual?live?.manual:live;
        close();anchor.focus();
        if(target?.choices.includes(mode)&&!target.disabled?.(mode))target.select(mode);
       });
       side.appendChild(option);
      }
     }
     addChoices(row,false);
     if(row.manual&&!policy.hidden(manualKey)){separator(side);addChoices(row.manual,true);}
     side.addEventListener('keydown',event=>{
      if(event.key==='ArrowLeft'||event.key==='Escape'){event.preventDefault();hideSide();item.focus();}
      if(event.key==='ArrowUp'||event.key==='ArrowDown'){
       event.preventDefault();
       const buttons=Array.from(side.children).filter(b=>b.type==='button'&&!b.disabled),step=event.key==='ArrowUp'?-1:1;
       buttons[(buttons.indexOf(event.target)+buttons.length+step)%buttons.length].focus();
      }
     });
     container.appendChild(side);panels.add(side);
     const right=parent.offsetLeft+parent.offsetWidth;
     side.style.left=(right+sideWidth<=container.clientWidth?right:parent.offsetLeft-sideWidth)+'px';
     alignSide();
     if(focus)side.querySelector('[aria-checked=true]')?.focus();
    }
    item.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')showSide(false);});
    item.addEventListener('click',()=>showSide(true));
    item.addEventListener('keydown',event=>{if(event.key==='ArrowRight'){event.preventDefault();showSide(true);}});
   }
  }
  function playerFileRows(parent,path,anchor){
   if(editorFileMenu||path!=='menu.file'||typeof playerFiles!=='function')return;
   const saveIcon=main&&browserSaveNowKeys().every(policy.allowed); //this bar's save icon, usable: it takes Save Petz's place (BROWSER_SAVE_NOW)
   const rows=BROWSER_PLAYER_FILE_COMMANDS.filter(row=>!(row.kind==='save'&&saveIcon)&&!browserPlayerFileKeys(row.kind).some(policy.hidden));if(!rows.length)return;
   if(parent.children.length)separator(parent);
   for(const row of rows){const allowed=()=>browserPlayerFileKeys(row.kind).every(policy.allowed),item=button({displayText:browserPlayerFileCaption(row.kind,i18n.t),id:row.id,flags:0},{key:row.key,allowed:allowed()});item.dataset.portCommand=row.kind;
    item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();playerFiles(row.kind);});parent.appendChild(item);}
  }
  // Editor additions are presentation-only; the original menu graph stays intact.
  function editorFileRows(parent,path,anchor){
   if(!editorFileMenu||path!=='menu.file')return;
   const id=61500,key='menu.editor.file.delete',allowed=()=>policy.allowed('menu.file')&&policy.allowed(key)&&policy.allowed('command.'+id)&&editorFiles?.canDelete()===true;
   if(policy.hidden(key)||policy.hidden('command.'+id))return;
   const item=button({displayText:i18n.t('editor.delete'),id,flags:0},{key,allowed:allowed()});item.dataset.portCommand='delete-playscene';
   item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();send(hwnd,0x111,id,0);});parent.appendChild(item);
  }
  // Group only the rendered rows: native menu positions, command IDs and
  // deployment keys still belong to their original owners.
  function organizeOptions(parent,path){
   if(path!=='menu.options'||originalOrder)return;
   const items=[...parent.children].filter(node=>node.dataset.uiControl),placed=new Set();
   const groups=[
    ['general_options','hosts_options','sound_options','voice_commands','behavior_options','mutation_options','hex_options','keybind_options','online_options'],
    ['screen_saver_options'],
    ['mods','debug_options'],
    ['cleanup','put_all_petz_away','cleanup_toy_closet','cleanup_clothes_closet'],
   ].map(keys=>keys.flatMap(key=>{const row=items.find(node=>node.dataset.uiControl===path+'.'+key);if(!row)return [];placed.add(row);return [row];}));
   groups[0].push(...items.filter(row=>!placed.has(row)));
   for(const node of [...parent.children])node.remove();
   for(const group of groups){if(!group.length)continue;if(parent.children.length)separator(parent);for(const row of group)parent.appendChild(row);}
  }
  function importRow(parent,parentPath,anchor){
   const {id,text,parent:importParent}=BROWSER_IMPORT_PET_COMMAND,keys=browserImportPetKeys();
   if(typeof importPet!=='function'||parentPath!==importParent||keys.some(policy.hidden))return;
   const allowed=()=>keys.every(policy.allowed),item=button({text,displayText:i18n.t('menu.file.importFrom.petz5'),flags:0,id},{key:keys[0],hidden:false,allowed:allowed()});item.dataset.portCommand='import-pet';
   item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();importPet();});parent.appendChild(item);
  }
  const localFilesUsable=parentPath=>!editorFileMenu&&parentPath===BROWSER_LOCAL_FILES_COMMAND.parent&&typeof optionsPanels?.localFiles==='function'&&browserLocalFilesKeys().every(key=>!policy.hidden(key)&&policy.allowed(key));
  // The Picture Gallery's row follows the File Manager row wherever that row's place is (shown or not).
  function galleryRow(parent,parentPath,anchor,separate){
   const {id,parent:fileMenu}=BROWSER_PICTURE_GALLERY_COMMAND,keys=browserPictureGalleryKeys();
   if(editorFileMenu||parentPath!==fileMenu||typeof optionsPanels?.pictureGallery!=='function'||keys.some(policy.hidden))return false;
   if(separate)separator(parent);
   const allowed=()=>keys.every(policy.allowed),item=button({displayText:i18n.t('picturePicker.gallery'),flags:0,id},{key:keys[1],allowed:allowed()});item.dataset.portCommand='picture-gallery';
   item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();optionsPanels.pictureGallery();});parent.appendChild(item);return true;
  }
  function localFilesRow(parent,parentPath,anchor,separate){const shown=localFilesOnly(parent,parentPath,anchor,separate);return galleryRow(parent,parentPath,anchor,separate&&!shown)||shown;}
  function localFilesOnly(parent,parentPath,anchor,separate){
   const {id,parent:fileMenu}=BROWSER_LOCAL_FILES_COMMAND,keys=browserLocalFilesKeys();
   if(editorFileMenu||parentPath!==fileMenu||typeof optionsPanels?.localFiles!=='function'||keys.some(policy.hidden))return false;
   if(separate)separator(parent);
   const allowed=()=>keys.every(policy.allowed),item=button({displayText:i18n.t('menu.file.localFiles'),flags:0,id},{key:keys[1],allowed:allowed()});item.dataset.portCommand='local-files';
   item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();optionsPanels.localFiles();});parent.appendChild(item);return true;
  }
  function open(menu,anchor,index,path){
   if(anchor.disabled||!policy.allowed(path))return;
   close(false);if(nativeMenuLoop&&!inMenuLoop){inMenuLoop=true;send(hwnd,0x211,0,0);send(hwnd,0x116,handle,0);}if(menu!==null)send(hwnd,0x117,menu,index); /*menu null: the port's Tools menu, which the window procedure does not know*/const panel=doc.createElement('div');presentBrowserMenuPanel(panel);Object.assign(panel.style,{position:'absolute',top:'22px',left:`${anchor.offsetLeft}px`,minWidth:'180px',maxWidth:'100%',maxHeight:`${Math.max(0,container.parentElement.clientHeight-48)}px`,zIndex:'10'});
   let activateSaver=null,fileExit=null;
   function rows(parent,items,parentPath,sourceMenu){
    let pendingSeparator=false,hasRow=false;
    if(parentPath===BROWSER_IMPORT_PETZ_4_COMMAND.parent)items=[...items,BROWSER_IMPORT_PETZ_4_COMMAND];
    if(parentPath==='menu.options'&&!originalOrder&&!idle&&!editorFileMenu&&items.some(item=>item.id===20014)){
     items=[...items,{id:61212,text:'Put All Petz Away',displayText:i18n.t('menu.options.putAllPetzAway'),flags:0}];
    }
    for(const [index,item]of items.entries()){
     if(!item.text&&item.id===0){if(hasRow)pendingSeparator=true;continue;}
     const row=state(item,parentPath),moved=localFilesUsable(parentPath)&&(item.id===BROWSER_LOCAL_FILES_COMMAND.after||Boolean(item.children)&&row.key===BROWSER_IMPORT_FROM.key); //Select Skinz... and Import From are in File Manager
     if(row.hidden||moved){if(item.id===BROWSER_LOCAL_FILES_COMMAND.after&&localFilesRow(parent,parentPath,anchor,pendingSeparator)){pendingSeparator=false;hasRow=true;}continue;}
     const fileFooter=parentPath==='menu.file'&&!editorFileMenu&&!originalOrder&&(item.id===20001||item.id===20003);
     if(pendingSeparator&&!fileFooter){separator(parent);pendingSeparator=false;}
     const link=parentPath==='menu.web'&&petzWebLinks.get(item.id);
     const b=link?button({...item,displayText:link.text},row):item===BROWSER_IMPORT_PETZ_4_COMMAND
      ?button({...item,displayText:i18n.t('menu.file.importFrom.petz4')},row)
      :button(item,row,{menu:sourceMenu,index,parentPath});
     if(item.children){b.setAttribute('aria-haspopup','menu');b.addEventListener('click',()=>{if(b.disabled||!policy.allowed(row.key))return;const children=doc.createElement('div');children.setAttribute('role','menu');Object.assign(children.style,{display:'flex',flexDirection:'column',paddingLeft:'12px'});send(hwnd,0x117,item.children,index);rows(children,resources.menuItems(item.children),row.key,item.children);b.replaceWith(children);});}
     else if(link)b.addEventListener('click',()=>{
      if(b.disabled||!allowsCommand(hwnd,item.id))return;
      close();anchor.focus();
      const win=doc.defaultView;
      // The installed game (either game's window) hands these addresses to the system browser (desktop/src/main.rs).
      if(win.__REFRAMED_DESKTOP__===true)win.location.assign(link.url);
      else win.open(link.url,'_blank','noopener,noreferrer');
     });
     else b.addEventListener('click',()=>{if(b.disabled||!allowsCommand(hwnd,item.id))return;close();anchor.focus();if(item.id===0x4e23&&exitPaused?.(hwnd)===true)return;send(hwnd,0x111,item.id,0);});
     if(fileFooter){if(item.id===20001)activateSaver=b;else fileExit=b;continue;}
     hasRow=true;
     parent.appendChild(b);if(item.id===BROWSER_LOCAL_FILES_COMMAND.after)localFilesRow(parent,parentPath,anchor,false);
    }
    // A File menu with no Select Skinz... of its own (the page's File menu before Run and after Close) has File Manager
    // first, so a player can delete or switch off files without a running game.
    if(!items.some(item=>item.id===BROWSER_LOCAL_FILES_COMMAND.after))localFilesRow(parent,parentPath,anchor,false);
    importRow(parent,parentPath,anchor);
   }
   if(menu===null)(path===BROWSER_SCENE_MENU?sceneMenuRows:toolsRows)(panel,anchor);else if(path==='menu.help'&&helpMenu)helpRows(panel,anchor);else rows(panel,resources.menuItems(menu),path,menu);playerFileRows(panel,path,anchor);editorFileRows(panel,path,anchor);optionsRows(panel,path,anchor);organizeOptions(panel,path);
   if(path==='menu.help'&&onCheckForUpdates){
    const entry={key:'check_for_updates',action:'check-for-updates',command:61213};
    const key='menu.help.'+entry.key;
    if(!policy.hidden(key)&&!policy.hidden('command.'+entry.command)){
     const allowed=()=>policy.allowed('menu.help')&&policy.allowed(key)&&allowsCommand(hwnd,entry.command);
     const item=button({displayText:i18n.t('menu.help.checkForUpdates'),id:entry.command,flags:0},{key,allowed:allowed()});
     item.addEventListener('click',()=>{if(item.disabled||!allowed())return;close();anchor.focus();onCheckForUpdates(entry);});
     if(panel.children.length)separator(panel);
     panel.appendChild(item);
    }
   }
   for(const item of [activateSaver,fileExit]){
    if(!item)continue;
    if(panel.children.length)separator(panel);
    panel.appendChild(item);
   }
   container.appendChild(panel);panels.add(panel);
   // A menu that would reach past the bar's right end (the last heading on a narrow phone) opens moved left to end there.
   const over=panel.offsetLeft+panel.offsetWidth-container.clientWidth;if(over>0)panel.style.left=`${Math.max(0,panel.offsetLeft-over)}px`;
   panel.querySelector('button:not(:disabled)')?.focus();
  }
  // Tools, then Scene, come after Options (the resource's menu 1): before the first later menu, or last when there is none.
  let portPlaced=toolsText===null&&sceneText===null,stopScene=null;
  function toolsHeader(){
   const key=BROWSER_BREED_COMMAND.parent,b=button({displayText:toolsText,children:true,flags:0,id:0},{key,allowed:policy.allowed(key)});b.setAttribute('aria-haspopup','menu');
   b.addEventListener('click',()=>{if(!b.disabled)open(null,b,-1,key);});container.appendChild(b);bindings.push(b);
  }
  // Scene is greyed out while the room has no setting to show; the game tells when its rows change.
  function sceneHeader(){
   const key=BROWSER_SCENE_MENU,b=button({displayText:sceneText,children:true,flags:0,id:0},{key,allowed:true}),sync=()=>{b.disabled=!policy.allowed(key)||!sceneRows().length;};b.setAttribute('aria-haspopup','menu');sync();
   b.addEventListener('click',()=>{if(!b.disabled)open(null,b,-1,key);});container.appendChild(b);bindings.push(b);
   stopScene=sceneMenu.subscribe?.(sync)??null;
  }
  function portHeaders(){portPlaced=true;if(toolsText!==null)toolsHeader();if(sceneText!==null)sceneHeader();}
  for(const {index,item,row,text}of headers){
   if(index>1&&!portPlaced)portHeaders();
   const b=button(item,row);b.textContent=text;b.setAttribute('aria-haspopup','menu');
   b.addEventListener('click',()=>{if(b.disabled)return;if(item.children)open(item.children,b,index,row.key);else if(allowsCommand(hwnd,item.id))send(hwnd,0x111,item.id,0);});container.appendChild(b);bindings.push(b);
  }
  if(!portPlaced)portHeaders();
  // The download and save icons (BROWSER_BACK_UP_NOW, BROWSER_SAVE_NOW) on the main window's bar, after its menus and in
  // that order: each made whole, then added. With backUpNow, the download icon alone.
  const fileIcons=!main?[]:typeof playerFiles==='function'?[[BROWSER_BACK_UP_NOW,browserBackUpNowKeys(),i18n.t('backup.now'),playerFiles],[BROWSER_SAVE_NOW,browserSaveNowKeys(),i18n.t('action.save'),playerFiles]]
   :typeof backUpNow?.press==='function'?[[BROWSER_BACK_UP_NOW,browserBackUpNowKeys(),i18n.t(backUpNow.label),()=>backUpNow.press()]]:[];
  for(const [icon,keys,text,press]of fileIcons){
   if(keys.some(policy.hidden))continue;const b=doc.createElement('button'),glyph=doc.createElement('span'),allowed=()=>keys.every(policy.allowed);b.type='button';b.setAttribute('role','menuitem');b.dataset.uiControl=icon.key;b.dataset.portCommand=icon.kind;b.title=text;b.setAttribute('aria-label',text);b.disabled=!allowed();glyph.setAttribute('aria-hidden','true');b.appendChild(glyph);
   b.addEventListener('click',()=>{if(b.disabled||!allowed())return;close();press(icon.kind);});container.appendChild(b);bindings.push(b);}
  let stopFullScreen=()=>{};
  // The full screen icon (BROWSER_FULL_SCREEN), last in the corner, where the browser lets a page fill the screen.
  if(main&&browserFullScreenAvailable(doc)&&!policy.hidden(BROWSER_FULL_SCREEN.key)){
   const b=doc.createElement('button'),glyph=doc.createElement('span'),sync=()=>{const on=doc.fullscreenElement!=null,text=i18n.t(on?'fullscreen.leave':'mobile.fullscreen');b.setAttribute('aria-pressed',String(on));b.title=text;b.setAttribute('aria-label',text);};
   b.type='button';b.setAttribute('role','menuitem');b.dataset.uiControl=BROWSER_FULL_SCREEN.key;b.dataset.portCommand=BROWSER_FULL_SCREEN.kind;b.disabled=!policy.allowed(BROWSER_FULL_SCREEN.key);glyph.setAttribute('aria-hidden','true');b.appendChild(glyph);sync();
   b.addEventListener('click',()=>{if(b.disabled)return;close();void toggleBrowserFullScreen(doc);});doc.addEventListener('fullscreenchange',sync);stopFullScreen=()=>doc.removeEventListener('fullscreenchange',sync);container.appendChild(b);bindings.push(b);}
  const key=event=>{if(event.key==='Escape'){const owned=nativeMenuLoop&&inMenuLoop;close();bindings.find(b=>!b.disabled)?.focus();event.preventDefault();if(owned)event.stopPropagation();}};container.addEventListener('keydown',key);
  return{height:22,close,dispose(){disposed=true;stopDismissal();stopScene?.();close(false);inMenuLoop=false;owners.delete(hwnd);container.removeEventListener('keydown',key);stopFullScreen();for(const b of bindings)b.remove();},resources};
 }
 return{attachMenu,allowsCommand};
}
