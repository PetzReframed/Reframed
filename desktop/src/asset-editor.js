import {classicDialogSheet} from '../../web/shared/browser-classic-dialog-style.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {editorDrafts} from './editor-drafts.js';
import {editorSessions,editorSessionsPanel,nextSessionTitle} from './editor-sessions.js';
import {createTrial,PEN_SIZE} from './editor-trial.js';
import {penColorButton} from './editor-pen-color.js';
import {penInput} from './editor-pen-input.js';
import {editorConnection} from './editor-connection.js';
import {createEditorTemplates} from './editor-templates.js';
import {createWorkspace} from './editor-workspace.js';
import {targets,targetNames} from './editor-target.js';
import {checkOwnerName,CREATION_DATE_MAX,CREATION_DATE_MIN,localTodayDate,OWNER_NAME_MAX,parseCreationDate} from './editor-pets.js';
import {editorLibrary} from './editor-library.js';
import {editorInstaller} from './editor-install.js';
import {createWorkFolderClient} from './editor-work-folder.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';

const PEN_CHECKERBOARD='repeating-conic-gradient(#d8d8d8 0 25%,#fff 0 50%) 0 0/16px 16px';
const penBackdrop=color=>color==='transparent'?PEN_CHECKERBOARD:color;

// MCP placement and captures use a fixed coordinate system. A single pet in
// Rotate View gets the whole pane, with one game pixel per canvas pixel.
function testPen(canvas){
 let background='transparent',zoom=1;
 const ctx=canvas.getContext('2d'),layers=new Map();
 function nativeView(){
  if(layers.size===1)return layers.values().next().value.nativeView;
 }
 function paint(target,pet){
  const {width,height}=target.canvas;
  target.imageSmoothingEnabled=false;
  target.clearRect(0,0,width,height);
  if(background!=='transparent'){
   target.fillStyle=background;
   target.fillRect(0,0,width,height);
  }
  if(pet){
   const w=pet.width*zoom,h=pet.height*zoom;
   target.drawImage(pet,Math.round((width-w)/2),Math.round((height-h)/2),w,h);
   return;
  }
  for(const {image,x,y,width,height} of [...layers.values()].sort((a,b)=>a.y-b.y)){
   target.drawImage(image,x-width/2,y-height,width,height);
  }
 }
 function draw(){
  const pet=nativeView();
  canvas.classList.toggle('native',!!pet);
  const width=pet?canvas.clientWidth:PEN_SIZE.width,height=pet?canvas.clientHeight:PEN_SIZE.height;
  if(!width||!height)return;
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  paint(ctx,pet);
 }
 const observer=new ResizeObserver(()=>{if(nativeView())draw();});
 observer.observe(canvas.parentElement);
 draw();
 return {
  get background(){return background;},
  set background(color){background=color;draw();},
  get native(){return !!nativeView();},
  get zoom(){return zoom;},
  set zoom(value){zoom=Math.max(1,Math.min(4,value));draw();},
  place({assetId,x,y,size},{width,height,rgba,nativeView,canvas}){
   const image=canvas??document.createElement('canvas');
   if(!canvas){
    image.width=width;image.height=height;
    image.getContext('2d').putImageData(new ImageData(rgba,width,height),0,0);
   }
   const scale=size/Math.max(width,height);
   layers.set(assetId,{image,x,y,nativeView,width:Math.round(width*scale),height:Math.round(height*scale)});
   draw();
  },
  clear(id){if(id===undefined)layers.clear();else layers.delete(id);zoom=1;draw();},
  image(){
   if(!nativeView())return canvas.toDataURL('image/png').split(',')[1];
   const capture=document.createElement('canvas');
   capture.width=PEN_SIZE.width;capture.height=PEN_SIZE.height;
   paint(capture.getContext('2d'));
   return capture.toDataURL('image/png').split(',')[1];
  },
  dispose(){observer.disconnect();}
 };
}

const styles=`
:host{display:block;width:100%;height:100%}
[hidden]{display:none!important}
*{box-sizing:border-box;min-width:0}
.panel,dialog.nd-window{font:12px Tahoma,"Microsoft Sans Serif",Arial,sans-serif}
.panel{display:flex;flex-direction:column;height:100%;padding:4px 8px 8px;gap:7px}
.nd-window.panel{overflow:auto}
.panel>*{flex:none}
header.nd-caption{position:relative;flex:none}
.panel>header.nd-caption{margin:0 -4px}
.bar,.details{display:flex;gap:5px;align-items:center;flex-wrap:wrap}
button,input,select{font:inherit}
button,header.nd-caption{user-select:none}
button{background:#d4d0c8;border:2px outset #eee;padding:5px 7px}
button:active{border-style:inset}
.nd-window.panel button:is(.nd-push,.nd-push:hover:not(:disabled)){height:25px;padding:0 6px}
.nd-window.panel button.nd-push:active:not(:disabled){padding:2px 5px 0 7px}
.panel select.nd-combo{flex:1}
.space{flex:1}
.pen-toggle{display:grid;place-items:center;width:28px}
.nd-window.panel button.pen-toggle:is(.nd-push,.nd-push:hover:not(:disabled)){padding:0}
.nd-window.panel button.pen-toggle:is(.nd-push,.nd-push:hover):not(:disabled){color:#142d55}
.nd-window.panel button.pen-toggle.nd-push:active:not(:disabled){padding:2px 0 0 2px;color:#142d55}
.nd-window.panel button.pen-toggle.nd-push:disabled{color:#929087}
.nd-window.panel button.pen-toggle[aria-pressed=true]:is(.nd-push,.nd-push:hover:not(:disabled)){box-shadow:inset 1px 1px #404040,inset -1px -1px white;background:#eeeae2}
.pen-toggle svg{width:16px;height:16px;fill:currentColor}
.connection,.actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
.connection input{grid-column:1/-1;grid-row:1;font:12px monospace;border:0;padding:5px}
.zoom>.bar{flex:1 0 150px;flex-wrap:nowrap}
.zoom .ages{flex-basis:168px;gap:2px}
.nd-window.panel .ages button:is(.nd-push,.nd-push:hover:not(:disabled)){padding-inline:2px}
.nd-window.panel .ages button.nd-push:active:not(:disabled){padding:2px 1px 0 3px}
.ages button:last-child{flex:1.55}
.nd-window.panel .zoom .ages button[aria-pressed=true]:is(.nd-push,.nd-push:hover:not(:disabled)){box-shadow:inset 1px 1px #404040,inset -1px -1px white;background:#eeeae2}
.recordings,.details{flex-wrap:nowrap}
.recordings button,.details button{flex:none}
.actions [aria-haspopup] span{display:inline-block;width:14px;height:14px;margin-right:5px;border:2px inset #eee;vertical-align:middle}
main,section{display:flex;flex-direction:column;gap:5px}
.panel>main{flex:1 0 auto}
section:first-child{flex:1}
section:last-child{order:-1;border-block:2px groove #eee;padding:5px 0}
.pen-title{flex-wrap:nowrap}
.pen-title b{margin-right:auto}
.hint{flex:1;text-align:center;color:#45423d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.draft-title{flex-wrap:nowrap;gap:4px;height:19px}
.draft-title b{margin-right:auto;flex:none}
.draft-title span{font-size:11px;color:#444;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nd-window.panel .draft-title button.draft-move:is(.nd-push,.nd-push:hover:not(:disabled)),.nd-window.panel .draft-title button.draft-select-toggle:is(.nd-push,.nd-push:hover:not(:disabled)){height:19px;padding:0 5px;font-size:10px;white-space:nowrap;flex:none}
.nd-window.panel .draft-title button.draft-move.nd-push:active:not(:disabled),.nd-window.panel .draft-title button.draft-select-toggle.nd-push:active:not(:disabled)){height:19px;padding:1px 4px 0 6px;font-size:10px;white-space:nowrap;flex:none}
.nd-window.panel .draft-title button.draft-move.nd-push{min-width:48px}
.nd-window.panel .draft-title button.draft-select-toggle.nd-push{min-width:60px}
.sessions-pane{padding:4px;font-size:11px;border:1px solid #808080;background:#d4d0c8;box-shadow:inset 1px 1px #fff}
.sessions-pane>[data-session-toggle]{display:flex;justify-content:space-between;align-items:center;width:100%;border:0;background:transparent;padding:1px 2px;font-family:inherit;font-weight:bold;text-align:left;cursor:default;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sessions-pane>[data-session-toggle]::after{content:'▴'}
.sessions-pane>[data-session-toggle][aria-expanded=false]::after{content:'▾'}
.sessions-body{display:flex;flex-direction:column;gap:4px;margin-top:4px}
.session-actions,.work-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
.nd-window.panel .session-actions button:is(.nd-push,.nd-push:hover:not(:disabled)),.nd-window.panel .work-actions button:is(.nd-push,.nd-push:hover:not(:disabled)){height:21px;padding:0 4px;font-size:11px}
.nd-window.panel .session-actions button.nd-push:active:not(:disabled),.nd-window.panel .work-actions button.nd-push:active:not(:disabled){height:21px;padding:2px 3px 0 5px;font-size:11px}
.work-folder{display:flex;flex-direction:column;gap:4px;padding:4px;font-size:11px;border:1px solid #808080;background:#d4d0c8;box-shadow:inset 1px 1px #fff}
.work-folder-head{display:flex;justify-content:space-between;align-items:center;gap:4px}
.work-folder-head span{font-size:10px;color:#45423d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.work-folder input{width:100%;font:11px monospace;border:0;padding:4px 5px}
.session-list{height:84px;max-height:clamp(54px,100vh - 670px,104px);overflow:auto}
.session-row{display:flex;flex-direction:column;gap:1px;width:100%;padding:2px 4px!important}
.session-name{font-weight:bold;overflow:hidden;text-overflow:ellipsis}
.session-meta{font-size:10px;opacity:.8;overflow:hidden;text-overflow:ellipsis}
.file-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-top:-2px}
.nd-window.panel .file-actions button:is(.nd-push,.nd-push:hover:not(:disabled)){padding-inline:1px}
.nd-window.panel .file-actions button.nd-push:active:not(:disabled){padding:2px 0 0 2px}
.panel [data-file-sidebar]{padding:4px;font-size:11px}
.panel [data-file-sidebar]>button{display:flex;justify-content:space-between;align-items:center;width:100%;border:0;font-family:inherit;text-align:left}
.panel [data-file-sidebar]>button::after{content:'▴'}
.panel [data-file-sidebar]>button[aria-expanded=false]::after{content:'▾'}
.panel [data-local-files-folders]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));height:120px;max-height:clamp(65px,100vh - 590px,120px);align-content:start;overflow:auto}
.panel [data-local-files-folder]{padding-left:5px!important}
.panel [data-local-files-folder][data-subfolder]{padding-left:17px!important}
.panel [data-local-files-folder=breeds][data-expanded=true]{grid-column:1/-1}
.panel [data-local-files-folder=breeds]::after{content:' ▸'}
.panel [data-local-files-folder=breeds][data-expanded=true]::after{content:' ▾'}
.drafts{flex:1 0 64px;height:0;margin-top:-2px;scroll-padding-top:25px;outline-offset:-3px;font:11px Tahoma,"Microsoft Sans Serif",Arial,sans-serif}
.drafts [data-column=name]{display:flex;gap:3px}
.drafts [data-column=name] span{overflow:hidden;text-overflow:ellipsis}
.drafts button{align-items:center}
.drafts:focus-visible,.drafts button:focus-visible{outline:1px dotted currentColor;outline-offset:-2px}
.empty{padding:8px 5px;color:#555}
.footer button{flex:1}
@media(max-width:940px){
 .footer .space{display:none}
 .nd-window.panel .footer button:is(.nd-push,.nd-push:hover:not(:disabled)){padding-inline:1px}
 .nd-window.panel .footer button.nd-push:active:not(:disabled){padding:2px 0 0 2px}
}
@media(max-height:610px){
 .panel{gap:4px;padding-bottom:4px}
}
@media(max-width:754px){
 .panel [data-local-files-folders]{grid-template-columns:1fr}
 .drafts [data-column=size]{display:none}
 .panel .file-actions,.panel .zoom,.panel .recordings,.panel .details,.panel .status{font-size:11px}
 .footer{display:grid;grid-template-columns:1fr 1fr}
 .nd-window.panel .actions button:is(.nd-push,.nd-push:hover:not(:disabled)){font-size:11px;padding-inline:1px}
 .nd-window.panel .actions button.nd-push:active:not(:disabled){font-size:11px;padding:2px 0 0 2px}
 .actions [aria-haspopup] span{width:10px;height:10px;margin-right:2px}
 .panel{padding-inline:6px}
 .panel .status{line-height:12px;height:44px;padding:3px}
}
.view{position:fixed;inset:0 var(--asset-trial-sidebar) 0 0;display:grid;place-items:center;container-type:size}
canvas{width:min(100cqw,160cqh);aspect-ratio:8/5;image-rendering:pixelated;cursor:crosshair;touch-action:none}
canvas.native{width:100%;height:100%;max-width:4096px;max-height:4096px}
.zoom button{flex:1}
canvas.turn{cursor:grab}canvas.turn:active{cursor:grabbing}
@media(max-width:1000px){.hint{display:none}}
.status{padding:5px;height:42px;overflow:auto;line-height:15px;border:1px inset #eee;background:#fffce5;overflow-wrap:anywhere}
dialog{font:inherit;max-width:min(420px,90vw);background:#d4d0c8;border:3px outset white}
dialog .bar{justify-content:flex-end}
dialog.nd-window{padding:3px;border:0}
dialog.nd-window .bar button:is(.nd-push,.nd-push:hover:not(:disabled)){min-width:82px;height:23px;padding:0 8px}
dialog.nd-window .bar button.nd-push:active:not(:disabled){min-width:82px;height:23px;padding:2px 7px 0 9px}
dialog.prompt-dialog{width:min(400px,92vw)}
dialog.prompt-dialog[open],dialog.rename-dialog[open]{display:flex;flex-direction:column}
.prompt-body{display:flex;flex-direction:column;gap:8px;padding:10px 12px 9px}
.prompt-body p,.prompt-body ul{margin:0}
.prompt-body ul{padding-left:20px}
dialog.terms{width:min(450px,94vw);max-width:none;max-height:94vh;overflow:auto;line-height:1.45}
dialog.terms[open]{display:flex;flex-direction:column}
.terms .nd-scroll{min-height:6em;overflow:auto;overflow-wrap:anywhere;padding:12px 12px 0}
.terms p{margin:3px 0 11px}
.terms .choices{flex:none;border-top:2px groove #eee;padding:6px 12px 9px}
.terms label{display:flex;align-items:flex-start;gap:6px;padding:3px 0}
.terms input{flex:none;margin:3px 0 0}
.terms .bar{margin-top:8px}
dialog.rename-dialog{width:min(340px,90vw)}
dialog.rename-dialog input,dialog.move-dialog input[type=text],dialog.pet-options-dialog input[type=text],dialog.pet-options-dialog input[type=date]{width:100%;border:0;padding:4px 5px;background:#fff;font:inherit}
dialog.move-dialog select.nd-combo{width:100%}
.move-note{font-size:11px;color:#45423d}
.move-switch{display:flex;align-items:center;gap:6px;user-select:none}
.pet-options-field{display:flex;flex-direction:column;gap:4px}
.pet-options-field>span{font-weight:bold}
.pet-options-date{display:flex;gap:5px;align-items:center}
.pet-options-date input[type=date]{flex:1}
.pet-options-error{font-size:11px;color:#9b1c1c}
`;
function openEditor(env,templates,installer,library,snapshot){
 const win=document.createElement('dialog');
 const host=document.createElement('div');
 win.append(host);
 const game=env.application();
 if(!game?.assetTrial)throw Error('Return to a running room to open the Test Pen.');
 win.style.cssText='--asset-trial-sidebar:clamp(190px,35vw,640px);position:fixed;inset:0 0 0 auto;width:var(--asset-trial-sidebar);height:100%;margin:0;padding:0;border:0;z-index:20';
 win.dataset.assetTrial='true';
 win.setAttribute('aria-label','AI Asset Editor');
 const root=host.attachShadow({mode:'open'});
 function element(parent,tag,label,cls){
  const node=document.createElement(tag);
  if(label!==undefined)node.textContent=label;
  if(cls)node.className=cls;
  parent.append(node);return node;
 }
 const sheet=new CSSStyleSheet();
 sheet.replaceSync(styles);
 root.adoptedStyleSheets=[classicDialogSheet(document),sheet];
 const panel=element(root,'div',undefined,'nd-window nd-frame3 nd-scroll panel');
 const report=message=>{status.textContent=message;};
 const fail=error=>report(error?.message||'Could not finish the operation.');
 function button(parent,label,action){
  const button=element(parent,'button',label);
  button.type='button';
  if(parent.closest('.nd-window'))button.className='nd-push';
  button.onclick=async()=>{try{await action();}catch(error){fail(error);}};
  return button;
 }
 const bar=parent=>element(parent,'div',undefined,'bar');
 function caption(parent,title,close){
  const heading=element(parent,'header',undefined,'nd-caption nd-has-close');
  const label=element(heading,'span',title);
  const exit=button(heading,undefined,close);
  exit.className='nd-close';
  exit.setAttribute('aria-label','Close');
  return label;
 }
 let closing=false;
 const close=async()=>{
  if(closing)return;
  closing=true;
  closeHelp();
  input.cancel();
  try{
   try{
    await Promise.all([server.stop(),trial.stop()]);
    await sessionOp.catch(()=>{});
    await flushSession().catch(()=>{});
   }
   finally{await game.assetTrial.close();}
  }finally{win.close();}
 };
 win.oncancel=event=>{event.preventDefault();void close().catch(fail);};
 caption(panel,'AI Asset Editor',close);
 const build=element(panel,'div',undefined,'bar');
 const buildLabel=element(build,'label','Build for','bar');
 buildLabel.style.flex='1';
 const target=element(buildLabel,'select',undefined,'nd-combo');
 for(const game of targets)target.add(new Option(targetNames[game],game));
 const preference='petz.editor.target',previous=env.storage?.getItem(preference);
 if(targets.includes(previous))target.value=previous;
 target.title='Choose the game before starting MCP. Stop MCP to switch targets.';
 const ownerPref='petz.editor.ownerName',dateModePref='petz.editor.creationDateMode',dateValuePref='petz.editor.creationDate';
 let storedOwner='',storedDateMode='today',storedDateValue=localTodayDate();
 try{
  const rawOwner=env.storage?.getItem(ownerPref);
  if(rawOwner)storedOwner=checkOwnerName(rawOwner);
  const rawMode=env.storage?.getItem(dateModePref);
  const rawDate=env.storage?.getItem(dateValuePref);
  if(rawMode==='custom'&&rawDate){
   storedDateValue=parseCreationDate(rawDate).iso;
   storedDateMode='custom';
  }
 }catch{}
 function currentPetDefaults(){
  const today=localTodayDate();
  return {
   ownerName:storedOwner||null,
   creationDateMode:storedDateMode,
   creationDate:storedDateMode==='custom'?storedDateValue:today
  };
 }
 function syncPetOptionsButton(){
  const info=currentPetDefaults();
  const who=info.ownerName??'(not set)';
  const when=info.creationDateMode==='today'?'Today ('+info.creationDate+')':info.creationDate;
  petOptions.title='Set Your Name and creation date for pets created in MCP.\nYour Name: '+who+'\nCreation Date: '+when;
 }
 function askPetOptions(){
  const prompt=element(root,'dialog',undefined,'nd-window nd-frame3 prompt-dialog pet-options-dialog');
  caption(prompt,'MCP Pet Options',()=>prompt.close());
  const content=element(prompt,'div',undefined,'prompt-body');
  const nameField=element(content,'label',undefined,'pet-options-field');
  element(nameField,'span','Your Name:');
  const nameInput=element(nameField,'input',undefined,'nd-sunken');
  nameInput.type='text';
  nameInput.maxLength=OWNER_NAME_MAX;
  nameInput.value=storedOwner;
  nameInput.placeholder='Name shown in Petz Profile and Family Tree';
  nameInput.setAttribute('aria-label','Your Name');
  const dateField=element(content,'div',undefined,'pet-options-field');
  element(dateField,'span','Creation Date:');
  const todayLabel=element(dateField,'label',undefined,'move-switch');
  const todayBox=element(todayLabel,'input');
  todayBox.type='checkbox';
  todayBox.checked=storedDateMode!=='custom';
  element(todayLabel,'span','Default to today ('+localTodayDate()+')');
  const dateRow=element(dateField,'div',undefined,'pet-options-date');
  const dateInput=element(dateRow,'input',undefined,'nd-sunken');
  dateInput.type='date';
  dateInput.min=CREATION_DATE_MIN;
  dateInput.max=CREATION_DATE_MAX;
  dateInput.value=storedDateMode==='custom'?storedDateValue:localTodayDate();
  dateInput.setAttribute('aria-label','Creation Date');
  const todayBtn=button(dateRow,'Today',()=>{
   dateInput.value=localTodayDate();
   todayBox.checked=true;
   syncDateInput();
  });
  function syncDateInput(){
   if(todayBox.checked)dateInput.value=localTodayDate();
   todayBtn.disabled=todayBox.checked;
  }
  todayBox.onchange=syncDateInput;
  dateInput.oninput=()=>{
   if(dateInput.value)todayBox.checked=false;
   syncDateInput();
  };
  dateInput.onchange=dateInput.oninput;
  syncDateInput();
  element(content,'p','Applied automatically to new pets created over MCP (pet_create).','move-note');
  const optionError=element(content,'p','','pet-options-error');
  optionError.hidden=true;
  const buttons=bar(content);
  const submit=()=>{
   optionError.hidden=true;
   let cleanOwner,mode,chosenDate;
   try{
    cleanOwner=checkOwnerName(nameInput.value);
    mode=todayBox.checked?'today':'custom';
    chosenDate=mode==='custom'?parseCreationDate(dateInput.value).iso:localTodayDate();
   }catch(error){
    optionError.textContent=error.message;
    optionError.hidden=false;
    return;
   }
   storedOwner=cleanOwner;
   storedDateMode=mode;
   storedDateValue=chosenDate;
   try{
    if(cleanOwner)env.storage?.setItem(ownerPref,cleanOwner);
    else env.storage?.removeItem(ownerPref);
    env.storage?.setItem(dateModePref,mode);
    if(mode==='custom')env.storage?.setItem(dateValuePref,chosenDate);
    else env.storage?.removeItem(dateValuePref);
   }catch{}
   syncPetOptionsButton();
   prompt.close();
   const when=mode==='today'?'today ('+chosenDate+')':chosenDate;
   report('Saved MCP pet options: Your Name '+(cleanOwner?'"'+cleanOwner+'"':'(unset)')+', creation date '+when+'.');
  };
  button(buttons,'Save',submit);
  button(buttons,'Cancel',()=>prompt.close());
  nameInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();submit();}});
  prompt.onclose=()=>prompt.remove();
  prompt.showModal();
  nameInput.focus();
  nameInput.select();
 }
 const petOptions=button(build,'Options…',askPetOptions);
 syncPetOptionsButton();
 const toolbar=bar(panel);
 toolbar.classList.add('connection');
 const toggle=button(toolbar,'Start MCP',toggleMcp);
 toggle.dataset.mcpToggle='';
 const address=element(toolbar,'input',undefined,'nd-sunken');
 address.readOnly=true;address.placeholder='Server stopped';address.setAttribute('aria-label','MCP URL');
 const manual=element(panel,'textarea');
 manual.readOnly=true;manual.hidden=true;manual.style.width='100%';
 manual.setAttribute('aria-label','Copy connection details');
 const hideCopy=()=>{manual.hidden=true;manual.value='';};
 manual.onblur=hideCopy;
 const copy=async text=>{
  const link=credentials;
  try{
   await navigator.clipboard.writeText(text);
   if(link===credentials)report('Copied. Share credentials only with your chosen local client.');
  }catch{
   if(link!==credentials)return;
   manual.value=text;manual.hidden=false;manual.focus();manual.select();
   report('Copy the selected text, then click outside the box to hide it.');
  }
 };
 const config=button(toolbar,'Copy Config',()=>copy(JSON.stringify({mcpServers:{petz:{type:'http',url:address.value,headers:{Authorization:'Bearer '+credentials.token}}}},null,2)));
 const url=button(toolbar,'Copy URL',()=>copy(address.value));
 const auth=button(toolbar,'Copy Token',()=>copy(credentials.token));
 const workFolder=env.workFolder??createWorkFolderClient(env.fetch);
 let workFolderInfo=null,workFolderBusy=false;
 const workPane=element(panel,'div',undefined,'work-folder');
 workPane.hidden=true;
 const workHead=element(workPane,'div',undefined,'work-folder-head');
 element(workHead,'b','MCP Work Folder');
 const workBadge=element(workHead,'span','Default');
 const workPathInput=element(workPane,'input',undefined,'nd-sunken');
 workPathInput.readOnly=true;
 workPathInput.setAttribute('aria-label','MCP work folder');
 const workActions=element(workPane,'div',undefined,'work-actions');
 function applyWorkFolderInfo(info){
  workFolderInfo=info;
  workPane.hidden=!info;
  if(!info)return;
  workPathInput.value=info.workFolder;
  workPathInput.title='Work folder: '+info.workFolder+'\nExports folder: '+info.exportFolder;
  workBadge.textContent=info.isDefault?'Default (exports/)':'Custom (exports/)';
  workBrowse.disabled=workOpen.disabled=workFolderBusy;
  workReset.disabled=workFolderBusy||info.isDefault===true;
 }
 async function runWorkFolderOp(op){
  if(!workFolder||workFolderBusy)return;
  workFolderBusy=true;
  applyWorkFolderInfo(workFolderInfo);
  try{await op();}
  finally{workFolderBusy=false;applyWorkFolderInfo(workFolderInfo);}
 }
 const workBrowse=button(workActions,'Browse…',()=>runWorkFolderOp(async()=>{
  const result=await workFolder.pick();
  applyWorkFolderInfo(result);
  if(result?.picked)report('MCP work folder set to '+result.workFolder+' (exports: '+result.exportFolder+').');
 }));
 const workOpen=button(workActions,'Open',()=>runWorkFolderOp(async()=>{
  const result=await workFolder.open('work');
  report('Opened '+result.opened+'.');
 }));
 const workReset=button(workActions,'Reset',()=>runWorkFolderOp(async()=>{
  const result=await workFolder.reset();
  applyWorkFolderInfo(result);
  report('Reset MCP work folder to '+result.workFolder+'.');
 }));
 if(workFolder){
  void workFolder.info().then(info=>{
   if(closing)return;
   applyWorkFolderInfo(info);
   if(info?.warning)report(info.warning);
  }).catch(()=>{});
 }
 const body=element(panel,'main');
 const sidebar=element(body,'section');
 const store=globalThis.indexedDB?editorSessions():null;
 let activeSessionId=null,sessionRows=[],hydrating=false,dirty=false,persistChain=Promise.resolve(),sessionOp=Promise.resolve(),switchingSession=false,pendingUiSessionOp=false,bulkUpdating=false;
 function serializeSessionOp(work){
  const run=sessionOp.then(work,work);
  sessionOp=run.then(()=>{},()=>{});
  return run;
 }
 function runUiSessionOp(work){
  if(!store)return Promise.reject(Error('Workbench sessions are unavailable.'));
  if(pendingUiSessionOp||switchingSession)return Promise.reject(Error('A session switch is already in progress.'));
  pendingUiSessionOp=true;
  sessionPanel.setBusy(true);
  return serializeSessionOp(async()=>{
   if(closing)return;
   return work();
  }).finally(()=>{
   pendingUiSessionOp=false;
   if(!switchingSession)sessionPanel.setBusy(false);
   controls(!end.hidden);
  });
 }
 const formatSession=row=>row&&({sessionId:row.id,title:row.title,target:row.target,draftCount:row.draftCount,createdAt:row.createdAt,updatedAt:row.updatedAt,active:row.id===activeSessionId});
 const sessionPanel=editorSessionsPanel(sidebar,{
  onSelect:id=>void runUiSessionOp(()=>switchSessionCore(id)).catch(fail),
  onCreate:()=>void runUiSessionOp(()=>createNewSessionCore()).catch(fail),
  onRename:()=>{try{askRenameSession();}catch(error){fail(error);}},
  onDelete:()=>void requestDeleteSession().catch(fail)
 });
 if(!store)sessionPanel.element.hidden=true;
 const heading=bar(sidebar);
 heading.classList.add('draft-title');
 element(heading,'b','Drafts');
 const count=element(heading,'span');
 const moveItems=button(heading,'Move…',()=>{try{askMoveItems();}catch(error){fail(error);}});
 moveItems.classList.add('draft-move');
 moveItems.title='Move selected items to another session';
 moveItems.disabled=true;
 if(!store)moveItems.hidden=true;
 const selectToggle=button(heading,'Select All',()=>{
  if(list.allVisibleSelected)list.clearSelection();
  else list.selectAll();
 });
 selectToggle.classList.add('draft-select-toggle');
 selectToggle.disabled=true;
 const files=bar(sidebar);
 files.classList.add('file-actions');
 files.setAttribute('role','group');
 files.setAttribute('aria-label','Draft actions');
 const {t}=createBrowserI18n();
 let bin=createRecycleBin('drafts'),unwatch=()=>{};
 const draftHint='Select a draft or open a file to preview it.';
 const list=editorDrafts(sidebar,count,()=>{
  select(true,true);
  if(!list.value)report(list.folder==='recycle'?'Choose Restore, Delete or Empty Bin to manage discarded drafts.':draftHint);
 },()=>{
  controls(!end.hidden);
  if(list.folder!=='recycle'&&!list.selectedValues.length)report(draftHint);
 },()=>{
  if(list.folder==='recycle'){if(!eraseRecycled.disabled)eraseRecycled.click();}
  else if(!discard.disabled)discard.click();
 });
 list.element.before(heading,files);
 const refreshBin=()=>bin.list().then(list.setRecycled).catch(fail);
 function attachBin(sessionId){
  unwatch();
  bin=store&&sessionId?store.recycleBin(sessionId):createRecycleBin('drafts');
  unwatch=bin.watch(refreshBin);
 }
 const layout=new ResizeObserver(()=>{list.resize();sessionPanel.resize();});
 layout.observe(list.element);
 layout.observe(host);
 const choose=element(files,'input');
 choose.type='file';choose.hidden=true;
 const openFile=button(files,'Open File…',()=>{
  choose.accept=workspace.accept;
  choose.click();
 });
 const canSave=asset=>asset&&(!asset.previewOnly||asset.liveTrial);
 async function saveCopy(snapshot){
  const savedName=await library.save(snapshot),location=list.location(snapshot.assets.at(-1).kind);
  report('Saved '+savedName+' in '+location+'.');
  return {savedName,location};
 }
 const saveDraft=button(files,'Save Draft',async()=>{
  const ids=list.selectedValues.filter(id=>canSave(workspace.get(id)));
  if(!ids.length)return;
  saveDraft.disabled=true;
  try{
   if(ids.length===1){
    await saveCopy(workspace.snapshot(ids[0]));
   }else{
    for(const id of ids)await library.save(workspace.snapshot(id));
    report('Saved '+ids.length+' drafts in File Manager.');
   }
  }finally{controls(!end.hidden);}
 });
 let changingDraft=false;
 const discard=button(files,'Discard',async()=>{
  const ids=list.selectedValues;
  if(!ids.length)return;
  changingDraft=discard.disabled=true;
  bulkUpdating=ids.length>1;
  try{
   if(ids.length===1)await workspace.drop(ids[0]);
   else{
    await workspace.dropMany(ids);
    select(true);
    report('Moved '+ids.length+' drafts to '+t('localFiles.folder.recycle')+'.');
   }
  }finally{bulkUpdating=false;changingDraft=false;controls(!end.hidden);}
 });
 const restore=button(files,t('localFiles.action.restore'),async()=>{
  const ids=list.selectedRecycled;
  if(!ids.length)return;
  changingDraft=restore.disabled=true;
  bulkUpdating=ids.length>1;
  try{
   if(ids.length===1){
    const id=await bin.restore(ids[0],async snapshot=>{
     const id=await workspace.recover(snapshot);
     if(closing)throw Error('The editor closed before the draft was restored.');
     return id;
    });
    if(list.value!==id){list.select(id);select(true);}
    list.focus();
    report('Restored '+workspace.get(id).name+'.');
   }else{
    let lastId='',restored=0;
    try{
     for(const recycleId of ids){
      lastId=await bin.restore(recycleId,async snapshot=>{
       const id=await workspace.recover(snapshot);
       if(closing)throw Error('The editor closed before the draft was restored.');
       return id;
      });
      restored++;
     }
    }catch(error){
     if(lastId){list.select(lastId);select(true);}
     if(restored)report('Restored '+restored+' of '+ids.length+' drafts. '+error.message);
     else throw error;
     return;
    }
    if(lastId){list.select(lastId);select(true);}
    list.focus();
    report('Restored '+restored+' drafts.');
   }
  }finally{bulkUpdating=false;changingDraft=false;controls(!end.hidden);await refreshBin();}
 });
 const eraseRecycled=button(files,'Delete',async()=>{
  const ids=list.selectedRecycled;
  if(!ids.length)return;
  const label=ids.length===1?'this discarded draft':ids.length+' discarded drafts';
  if(!window.confirm('Permanently delete '+label+' from this session’s Recycle Bin? This cannot be undone.'))return;
  changingDraft=eraseRecycled.disabled=true;
  try{
   const deleted=await bin.eraseMany(ids);
   report('Permanently deleted '+deleted+(deleted===1?' item':' items')+' from the Recycle Bin.');
  }finally{changingDraft=false;await refreshBin();controls(!end.hidden);}
 });
 const emptyBin=button(files,'Empty Bin',async()=>{
  const total=list.recycledCount;
  if(!total)return;
  if(!window.confirm('Permanently delete all '+total+(total===1?' item':' items')+' in this session’s Recycle Bin? This cannot be undone.'))return;
  changingDraft=emptyBin.disabled=true;
  try{
   const deleted=await bin.clear();
   report('Emptied the Recycle Bin ('+deleted+(deleted===1?' item':' items')+' deleted).');
  }finally{changingDraft=false;await refreshBin();controls(!end.hidden);}
 });
 const scene=element(body,'section');
 const penTitle=bar(scene);
 penTitle.classList.add('pen-title');
 element(penTitle,'b','Test Pen');
 const hint=element(penTitle,'span','Drag to rotate · Shift + drag to spin','hint');
 function toggleIcon(label,alternate,off,on,action){
  const control=button(penTitle,undefined,action);
  control.classList.add('pen-toggle');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 16 16');
  svg.setAttribute('aria-hidden','true');
  svg.append(path);
  control.append(svg);
  function update(pressed){
   control.title=pressed?alternate:label;
   control.setAttribute('aria-label',control.title);
   control.setAttribute('aria-pressed',String(pressed));
   path.setAttribute('d',pressed?on:off);
  }
  update(false);
  return {control,update};
 }
 // Pausing and MCP input locking share a shield over the room only.
 const shield=element(root,'div',undefined,'view');
 shield.hidden=true;
 let paused=false,muted=false;
 const pause=toggleIcon('Pause Test Pen','Resume Test Pen',
  'M3 2h4v12H3zM9 2h4v12H9z','M4 2v12l10-6z',async()=>{
   pause.control.disabled=true;
   try{
    await game.assetTrial.setPaused(!paused);
    if(!live.dataset.trialReady)return;
    paused=!paused;
    shield.hidden=!paused&&unlock.hidden;
    pause.update(paused);
   }finally{pause.control.disabled=!live.dataset.trialReady;}
  });
 pause.control.disabled=true;
 const speaker='M1 5h3l4-4v14l-4-4H1z';
 const sound=toggleIcon('Mute sound','Unmute sound',
  speaker+'M10 5q3 3 0 6l-1-1q2-2 0-4zM12 2q7 6 0 12l-1-1.3q5.5-4.7 0-9.4z',
  speaker+'M10 5l2.5 2L15 5l1 1-2.4 2L16 10l-1 1-2.5-2-2.5 2-1-1 2.4-2L9 6z',()=>{
   muted=!muted;
   env.mutePen(muted);
   if(playing)playing.muted=muted;
   sound.update(muted);
  });
 const view=element(root,'div',undefined,'view');
 const canvas=element(view,'canvas');
 canvas.setAttribute('aria-label','Test Pen');
 const pen=testPen(canvas);
 view.style.background=penBackdrop(pen.background);
 const live=element(scene,'canvas',undefined,'trial');
 live.setAttribute('aria-label','Live Petz Test Pen');
 live.hidden=true; // MCP captures only. The player uses the game's actual window.
 const actions=bar(scene);
 actions.classList.add('actions');
 const background=penColorButton(actions,pen.background,color=>{pen.background=color;view.style.background=penBackdrop(color);});
 background.classList.add('nd-push');
 const unlock=button(actions,'Unlock Pen',()=>{
  setLocked(false);
  report('Player input restored. The trial is still running.');
 });
 function setLocked(locked){
  unlock.hidden=!locked;
  background.hidden=locked;
  shield.hidden=!paused&&!locked;
 }
 unlock.hidden=true;
 const reset=button(actions,'Reset View',()=>{setZoom(1);input.reset();});
 const zoomBar=bar(scene);
 zoomBar.classList.add('zoom');
 const zoom=bar(zoomBar);
 element(zoom,'span','Zoom');
 const smaller=button(zoom,'−',()=>setZoom(pen.zoom-1));
 const actual=button(zoom,'100%',()=>setZoom(1));
 const larger=button(zoom,'+',()=>setZoom(pen.zoom+1));
 smaller.setAttribute('aria-label','Zoom out');
 actual.setAttribute('aria-label','Actual size');
 larger.setAttribute('aria-label','Zoom in');
 const ages=bar(zoomBar);
 ages.classList.add('ages');
 ages.setAttribute('role','group');
 ages.setAttribute('aria-label','Preview age');
 const selectedDraft=()=>workspace.list().find(item=>item.assetId===list.value);
 const stageButtons=[['juvenile','Child'],['adult','Adult'],['saved','Saved Age']].map(([stage,label])=>{
  const control=button(ages,label,async()=>{
   input.cancel();
   const next=++selection;
   run.disabled=true;
   try{await workspace.place({assetId:list.value,stage},undefined,'pen_stage');}
   finally{if(next===selection)controls(!end.hidden);}
  });
  control.title='Choose the age for Rotate View and Run in Game. This ends any live trial and leaves the draft unchanged.';
  return {stage,control};
 });
 function showZoom(){
  const selected=selectedDraft(),pet=selected?.kind==='pet';
  for(const {stage,control} of stageButtons){
   control.disabled=!pet;
   control.setAttribute('aria-pressed',String(pet&&(trial.stage??selected.position?.stage??'saved')===stage));
  }
  const enabled=!view.hidden&&pen.native;
  actual.textContent=(enabled?pen.zoom:1)*100+'%';
  actual.disabled=!enabled;
  smaller.disabled=!enabled||pen.zoom===1;
  larger.disabled=!enabled||pen.zoom===4;
 }
 function setZoom(value){
  pen.zoom=value;
  showZoom();
 }
 canvas.onwheel=event=>{
  if(!pen.native||event.ctrlKey||!event.deltaY)return;
  event.preventDefault();
  setZoom(pen.zoom-Math.sign(event.deltaY));
 };
 async function playDraft(){
  input.cancel();
  const asset=workspace.get(list.value),toy=asset.kind==='toy';
  workspace.stopPlayback();
  await trial.run(toy?null:workspace.trialPet(asset),toy?asset:null,new AbortController().signal,workspace.supportFor(asset));
 }
 const run=button(actions,'Run in Game',playDraft);
 const rotate=button(actions,'Rotate View',()=>{
  select(true,false,trial.stage);
  if(list.value)report(rotate.textContent+' · '+workspace.get(list.value).name);
 });
 const end=button(actions,'End Trial',async()=>{
  const stage=trial.stage;
  await trial.stop();
  select(true,false,stage);
  report('Trial ended. Choose another draft or close the editor to return.');
 });
 end.hidden=rotate.hidden=true;
 const gameWindow=document.querySelector('[data-petz-main-window]');
 const gameMenu=gameWindow?.querySelector('[data-desktop-menu]');
 const wasInert=gameMenu?.inert;
 // A live trial exposes the 2px window frame and the space left by the Playpen's four-pixel width steps.
 // Match the preview background without moving the client or changing pointer coordinates.
 const gamePage=gameWindow?.closest('[data-game-view]')?.parentElement;
 const border=gameWindow?.style.borderColor,pageBackground=gamePage?.style.background;
 function penFrame(color){
  if(gameWindow)gameWindow.style.borderColor=color==='transparent'?'#d8d8d8':color??border;
  if(gamePage)gamePage.style.background=color===null?pageBackground:penBackdrop(color);
 }
 function trialKeys(event){
  if(event.isComposing||document.querySelector('dialog:modal')||root.querySelector('dialog:modal'))return;
  if(event.composedPath().includes(helpArea)&&viewer.diagnostics().open)return;
  if(event.type==='keyup'||event.key!=='Escape'){
   // Keep application shortcuts out of the temporary room.
   if(!event.composedPath().includes(win))event.stopPropagation();
   return;
  }
  event.preventDefault();
  event.stopPropagation();
  if(!event.repeat){
   if(openingHelp||helpArea.contains(viewer.element)&&viewer.diagnostics().open)closeHelp();
   else if(end.hidden)void close().catch(fail);
   else end.click();
  }
 }
 function controls(live){
  const selectedIds=list.selectedValues,single=selectedIds.length===1;
  const asset=single&&list.value?workspace.get(list.value):null,pet=asset?.kind==='pet';
  // Keep a view button and a trial button in the same two slots in every mode.
  run.hidden=reset.hidden=live;
  run.disabled=!(pet||asset?.liveTrial);
  reset.disabled=!pet;
  hint.style.visibility=pet&&!live?'visible':'hidden';
  canvas.title=pet&&!live?hint.textContent:'';
  rotate.hidden=end.hidden=!live;
  rotate.textContent=pet?'Rotate View':'Case Picture';
  penFrame(live?pen.background:null);
  view.hidden=live;
  showZoom();
  background.disabled=live;
  const saveable=selectedIds.some(id=>canSave(workspace.get(id)));
  const recycling=list.folder==='recycle';
  openFile.hidden=saveDraft.hidden=discard.hidden=recycling;
  restore.hidden=eraseRecycled.hidden=emptyBin.hidden=!recycling;
  saveDraft.disabled=changingDraft||!saveable;
  discard.disabled=changingDraft||!selectedIds.length;
  restore.disabled=changingDraft||!list.selectedRecycled.length;
  eraseRecycled.disabled=changingDraft||!list.selectedRecycled.length;
  emptyBin.disabled=changingDraft||!list.recycledCount;
  const moveCount=recycling?list.selectedRecycled.length:selectedIds.length;
  moveItems.hidden=!store;
  moveItems.disabled=!store||changingDraft||pendingUiSessionOp||switchingSession||!moveCount;
  selectToggle.disabled=changingDraft||!list.visibleCount;
  selectToggle.textContent=list.allVisibleSelected?'Clear':'Select All';
  const selectedAssets=recycling?[]:selectedIds.map(id=>workspace.get(id)).filter(Boolean);
  const exportable=selectedAssets.length>0&&selectedAssets.every(item=>canSave(item)&&!item.previewOnly);
  save.disabled=live||changingDraft||!exportable;
  keep.disabled=save.disabled||selectedAssets.some(item=>item.petz4===true||item.kind==='wallpaper');
 }
 const trial=createTrial({container:live,application:env.application,templates,report,getBackground:()=>pen.background,active(on,lockInput=false){
  if(on&&(!win.open||closing||win.querySelector('dialog[open]')||root.querySelector('dialog[open]')))throw Error('Finish the open dialog before starting a trial.');
  controls(on);
  setLocked(on&&lockInput);
 },ready(on){
  pause.control.disabled=!on;
  paused=false;
  if(!on)setLocked(false);
  pause.update(false);
 }});
 const recordingsBar=bar(scene);
 recordingsBar.classList.add('recordings');
 const tracks=element(recordingsBar,'select',undefined,'nd-combo');tracks.setAttribute('aria-label','Recording');
 button(recordingsBar,'Play Sound',playSound);
 button(actions,'Clear Pen',()=>{list.select('');select(true);report('Test Pen cleared. Your drafts are still available.');});
 const details=element(panel,'div',undefined,'details');
 const active=element(details,'select',undefined,'nd-combo');active.setAttribute('aria-label','Installed appearance');
 button(details,'Restore Original',async()=>{
  const id=active.value||null;
  await trial.stop();
  const live=await installer.remove(id);
  refresh();
  report(live?'Original restored. Take the item out again to see it.':'Restart Petz to restore the original appearance.');
 });
 const status=element(panel,'div','Choose a game, then start MCP. Only install work you trust.','status');
 status.setAttribute('role','status');
 const bottom=bar(panel);
 bottom.classList.add('footer');
 async function exportZip(ids,includeSupport=true){
  const file=await workspace.exportBundle(ids,{includeSupport});
  const lost=file.lost?.map(item=>item.code??item)??[];
  if(lost.includes('itemAdjectives')&&!window.confirm('Item files omit adjective changes. Save Draft keeps them. Export the artwork anyway?'))return;
  if(lost.some(code=>code!=='itemAdjectives')&&!window.confirm('Petz 4 cannot store mini-game scores. Export a copy without them?'))return;
  let savedTo=null;
  if(workFolder&&workFolderInfo){
   try{savedTo=(await workFolder.writeExport(file.name,file.bytes))?.fullPath??null;}catch{}
  }
  env.download(file);
  report(savedTo?'Exported '+file.name+' (also saved to '+savedTo+').':'Exported '+file.name+'.');
 }
 const save=button(bottom,'Export…',async()=>{
  const ids=list.selectedValues;
  if(!ids.length)return;
  if(ids.length>1)return exportZip(ids,true);
  const asset=workspace.get(ids[0]),linked=workspace.requiredSupportFor([asset]);
  if(!linked.length)return exportZip([asset.assetId],false);
  const prompt=element(root,'dialog',undefined,'nd-window nd-frame3 prompt-dialog');
  caption(prompt,'Export '+asset.name+' for '+targetNames[target.value],()=>prompt.close());
  const content=element(prompt,'div',undefined,'prompt-body');
  element(content,'p','Include these linked files in the exported ZIP?');
  const files=element(content,'ul');
  for(const item of linked)element(files,'li',item.name);
  const buttons=bar(content);
  const choose=pack=>{prompt.close();return exportZip([asset.assetId],pack);};
  button(buttons,'Include files',()=>choose(true));
  button(buttons,'File only',()=>choose(false));
  button(buttons,'Cancel',()=>prompt.close());
  prompt.onclose=()=>prompt.remove();
  prompt.showModal();
 });
 const keep=button(bottom,'Install…',async()=>{
  const ids=[...list.selectedValues];
  if(!ids.length)return;
  const selectedAssets=ids.map(id=>workspace.get(id));
  for(const asset of selectedAssets)await workspace.validate(asset,'reframed');
  const dependencies=workspace.requiredSupportFor(selectedAssets);
  for(const dep of dependencies)await workspace.validate(dep,'reframed');
  if(!win.open||!end.hidden||list.selectedValues.join(',')!==ids.join(','))return;
  const prompt=element(root,'dialog',undefined,'nd-window nd-frame3 prompt-dialog');
  const titleLabel=selectedAssets.length===1?selectedAssets[0].name:selectedAssets.length+' selected drafts';
  caption(prompt,'Install '+titleLabel+'?',()=>prompt.close());
  const content=element(prompt,'div',undefined,'prompt-body');
  const action=selectedAssets.length>1
   ?'Add these '+selectedAssets.length+' drafts to File Manager. Existing files will be left alone.'
   :['cat','dog','pig','bunny'].includes(selectedAssets[0].kind)
    ?'Add this new breed to File Manager. Existing breeds will be left alone.'
    :['toy','clothes'].includes(selectedAssets[0].kind)
     ?'Add this new '+(selectedAssets[0].kind==='toy'?'toy':'garment')+' to File Manager. Existing items will be left alone.'
     :'Keep this draft in File Manager. Existing files with the same name will be left alone.';
  element(content,'p',action);
  for(const asset of selectedAssets){
   if(asset.adjectives)element(content,'p',asset.name+' will use '+Object.entries(asset.adjectives)
    .map(([key,value])=>(/^\d+$/.test(key)?'adjective '+key:key)+' = '+value).join(', ')+'.');
  }
  if(dependencies.length){
   element(content,'p','Also installs these required files in File Manager:');
   const depList=element(content,'ul');
   for(const item of dependencies)element(depList,'li',item.name);
  }
  const buttons=bar(content);
  button(buttons,'Install',async()=>{
   prompt.close();
   await trial.stop();
   if(!win.open)return;
   if(ids.some((id,index)=>workspace.get(id)!==selectedAssets[index]))throw Error('Draft changed. Review it again.');
   const currentDeps=workspace.requiredSupportFor(selectedAssets);
   const {message,installed}=await installer.installAll(selectedAssets,currentDeps);
   let shortcutFailed=false;
   for(const item of installed){
    try{await library.installed(item);}
    catch{shortcutFailed=true;}
   }
   report(shortcutFailed?message+' Some shortcuts could not be added to Editor folders.':message);
   refresh();
  });
  button(buttons,'Cancel',()=>prompt.close()).autofocus=true;
  prompt.onclose=()=>prompt.remove();
  prompt.showModal();
 });
 element(bottom,'span',undefined,'space');
 button(bottom,'Close',close);
 // The game workspace can be scaled below the pen preview. Keep the same
 // Help window in the editor's light DOM so it draws above both pen modes.
 const viewer=env.helpViewer,helpArea=element(win,'div');
 helpArea.style.cssText='position:fixed;inset:0 var(--asset-trial-sidebar) 0 0;pointer-events:none;z-index:1';
 let helpHome,openingHelp=false;
 function closeHelp(){
  if(openingHelp||helpHome)viewer.quit();
  if(helpHome){
   viewer.element.removeEventListener('keydown',afterHelp);
   helpHome.append(viewer.element);
  }
  helpHome=null;
 }
 const guide=button(bottom,'Help',async()=>{
  if(openingHelp||closing)return;
  openingHelp=true;
  try{
   await viewer.page('asset-editor');
   if(closing||!win.open||!viewer.diagnostics().open)return;
   const layer=viewer.element;
   if(!helpHome){
    helpHome=layer.parentElement;
    layer.addEventListener('keydown',afterHelp);
   }
   helpArea.append(layer);
   const body=layer.querySelector('[data-help-region="body"]');
   body.tabIndex=-1;
   body.focus({preventScroll:true});
  }finally{openingHelp=false;}
 });
 function afterHelp(){
  if(!viewer.diagnostics().open)guide.focus({preventScroll:true});
 }
 helpArea.addEventListener('click',afterHelp);
 let credentials,playing,audioURL;
 function scheduleSave(){
  if(!store||!activeSessionId||hydrating)return;
  dirty=true;
  persistChain=persistChain.then(async()=>{
   if(!dirty||!activeSessionId)return;
   const id=activeSessionId,state=workspace.exportSession();
   dirty=false;
   await store.save(id,state);
   sessionRows=await store.list();
   sessionPanel.render(sessionRows,activeSessionId);
  }).catch(fail);
 }
 async function flushSession(){
  if(dirty)scheduleSave();
  await persistChain;
 }
 async function refreshSessions(){
  if(!store)return;
  sessionRows=await store.list();
  sessionPanel.render(sessionRows,activeSessionId);
 }
 async function hydrateWorkspace(state,initialFolder=''){
  hydrating=true;
  try{
   await workspace.loadSession(state);
   target.value=state.target;
   list.reset();
   for(const item of workspace.list())list.add(workspace.get(item.assetId));
   list.setTarget(target.value,initialFolder);
  }finally{hydrating=false;}
 }
 async function switchSessionCore(id,{fromMcp=false,preview=true}={}){
  if(!store)throw Error('Workbench sessions are unavailable.');
  if(switchingSession)throw Error('A session switch is already in progress.');
  if(id===activeSessionId){
   const current=sessionRows.find(row=>row.id===id)??(await store.list()).find(row=>row.id===id);
   if(!current)throw Error('Choose an existing session.');
   return {...formatSession(current),target:target.value,draftCount:workspace.list().length};
  }
  switchingSession=true;
  sessionPanel.setBusy(true);
  try{
   await flushSession();
   const {meta,state}=await store.load(id);
   if(credentials&&state.target!==target.value)
    throw Error('This session uses '+targetNames[state.target]+'. Stop MCP and switch sessions in the editor.');
   input.cancel();
   silence();
   workspace.stopPlayback();
   await trial.stop();
   await store.setActive(id);
   activeSessionId=id;
   attachBin(id);
   await hydrateWorkspace(state,'');
   await refreshBin();
   await refreshSessions();
   const items=workspace.list();
   if(items.length)list.select(items.at(-1).assetId);
   select(preview);
   if(!fromMcp)report('Switched to '+meta.title+'.');
   return formatSession(meta);
  }finally{switchingSession=false;if(!pendingUiSessionOp)sessionPanel.setBusy(false);controls(!end.hidden);}
 }
 async function createNewSessionCore(title,{fromMcp=false}={}){
  if(!store)throw Error('Workbench sessions are unavailable.');
  if(switchingSession)throw Error('A session switch is already in progress.');
  switchingSession=true;
  sessionPanel.setBusy(true);
  try{
   await flushSession();
   input.cancel();
   silence();
   workspace.stopPlayback();
   await trial.stop();
   const meta=await store.create({title,target:target.value});
   activeSessionId=meta.id;
   attachBin(meta.id);
   await hydrateWorkspace({target:meta.target,serial:0,assets:[]},'');
   await refreshBin();
   await refreshSessions();
   select(true);
   if(!fromMcp)report('Started '+meta.title+'.');
   return formatSession(meta);
  }finally{switchingSession=false;if(!pendingUiSessionOp)sessionPanel.setBusy(false);controls(!end.hidden);}
 }
 async function renameSession(id,title){
  if(!store)throw Error('Workbench sessions are unavailable.');
  const targetId=id??activeSessionId;
  if(!targetId)throw Error('Choose an existing session.');
  const meta=await store.rename(targetId,title);
  await refreshSessions();
  report('Renamed session to '+meta.title+'.');
  return formatSession(meta);
 }
 function askRenameSession(){
  const current=sessionRows.find(row=>row.id===activeSessionId);
  if(!current)return;
  const prompt=element(root,'dialog',undefined,'nd-window nd-frame3 rename-dialog');
  caption(prompt,'Rename session',()=>prompt.close());
  const content=element(prompt,'div',undefined,'prompt-body');
  const box=element(content,'input',undefined,'nd-sunken');
  box.type='text';
  box.maxLength=80;
  box.value=current.title;
  box.setAttribute('aria-label','Session name');
  const buttons=bar(content);
  const submit=async()=>{
   const next=box.value.trim();
   if(!next)return;
   prompt.close();
   await renameSession(current.id,next);
  };
  button(buttons,'Rename',submit);
  button(buttons,'Cancel',()=>prompt.close());
  box.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();void submit().catch(fail);}});
  prompt.onclose=()=>prompt.remove();
  prompt.showModal();
  box.focus();
  box.select();
 }
 async function requestDeleteSession(){
  if(!store)throw Error('Workbench sessions are unavailable.');
  if(pendingUiSessionOp||switchingSession)throw Error('A session switch is already in progress.');
  const targetId=activeSessionId;
  const existing=sessionRows.find(row=>row.id===targetId)??(await store.list()).find(row=>row.id===targetId);
  if(!existing)throw Error('Choose an existing session.');
  if(!window.confirm('Delete session "'+existing.title+'" and its Recycle Bin? This cannot be undone.'))return;
  return runUiSessionOp(()=>deleteSessionCore(targetId,{fromMcp:false}));
 }
 async function deleteSessionCore(id,{fromMcp=false}={}){
  if(!store)throw Error('Workbench sessions are unavailable.');
  if(switchingSession)throw Error('A session switch is already in progress.');
  const targetId=id??activeSessionId;
  const existing=sessionRows.find(row=>row.id===targetId)??(await store.list()).find(row=>row.id===targetId);
  if(!existing)throw Error('Choose an existing session.');
  switchingSession=true;
  sessionPanel.setBusy(true);
  try{
   if(targetId!==activeSessionId){
    await store.remove(targetId);
    await refreshSessions();
    if(!fromMcp)report('Deleted session '+existing.title+'.');
    return {deleted:targetId,activeSession:formatSession(sessionRows.find(row=>row.id===activeSessionId)),sessions:sessionRows.map(formatSession)};
   }
   dirty=false;
   await persistChain.catch(()=>{});
   input.cancel();
   silence();
   workspace.stopPlayback();
   await trial.stop();
   const {remaining}=await store.remove(targetId);
   const candidate=credentials?remaining.find(row=>row.target===target.value):remaining[0];
   let nextMeta,nextState;
   if(candidate){
    await store.setActive(candidate.id);
    ({meta:nextMeta,state:nextState}=await store.load(candidate.id));
   }else{
    nextMeta=await store.create({target:target.value});
    nextState={target:nextMeta.target,serial:0,assets:[]};
   }
   activeSessionId=nextMeta.id;
   attachBin(nextMeta.id);
   await hydrateWorkspace(nextState,'');
   await refreshBin();
   await refreshSessions();
   const items=workspace.list();
   if(items.length)list.select(items.at(-1).assetId);
   select(true);
   if(!fromMcp)report('Deleted session '+existing.title+'.');
   return {deleted:targetId,activeSession:formatSession(nextMeta),sessions:sessionRows.map(formatSession)};
  }finally{switchingSession=false;if(!pendingUiSessionOp)sessionPanel.setBusy(false);controls(!end.hidden);}
 }
 async function moveItemsCore({assetIds,recycleIds,toSessionId,newSessionTitle,switchTo=false,fromMcp=false}={}){
  if(!store||!activeSessionId)throw Error('Workbench sessions are unavailable.');
  if(switchingSession)throw Error('A session switch is already in progress.');
  await flushSession();
  const prevValue=list.value;
  const result=await store.moveItems({
   fromSessionId:activeSessionId,
   workspace,
   assetIds,
   recycleIds,
   toSessionId,
   newSessionTitle,
   defaultTarget:target.value,
   allowSwitch:(_destMeta,destState)=>{
    if(switchTo&&credentials&&destState.target!==target.value)
     throw Error('This session uses '+targetNames[destState.target]+'. Stop MCP and switch sessions in the editor.');
   },
   beforeCommit:async plan=>{
    input.cancel();
    silence();
    workspace.stopPlayback();
    await trial.stop();
    if(closing)throw Error('The editor is closing.');
    bulkUpdating=plan.selectedIds.length>1;
   }
  }).finally(()=>{bulkUpdating=false;});
  if(result.mode==='recycle')await refreshBin();
  await refreshSessions();
  const updatedFrom=sessionRows.find(row=>row.id===result.fromMeta.id)??result.fromMeta;
  const updatedTo=sessionRows.find(row=>row.id===result.destMeta.id)??result.destMeta;
  let switched=false;
  if(switchTo){
   await switchSessionCore(updatedTo.id,{fromMcp,preview:false});
   switched=true;
   if(result.mode==='drafts'){
    const lastMoved=result.moved.at(-1)?.toAssetId;
    if(lastMoved){
     list.select(lastMoved);
     select(!fromMcp);
    }
   }else if(!fromMcp){
    root.querySelector('[data-local-files-folder=recycle]')?.click();
   }
  }else if(result.mode==='drafts'){
   if(prevValue&&!workspace.list().some(row=>row.assetId===prevValue))select(!fromMcp);
   else controls(!end.hidden);
  }else{
   controls(!end.hidden);
  }
  if(!fromMcp){
   if(result.mode==='drafts'){
    const label=result.moved.length===1?result.moved[0].name:result.moved.length+' drafts';
    const extra=result.copiedDependencies.length
     ?' (with '+(result.copiedDependencies.length===1?'1 linked file':result.copiedDependencies.length+' linked files')+')'
     :'';
    report('Moved '+label+extra+' to '+updatedTo.title+'.');
   }else{
    const label=result.moved.length===1?result.moved[0].name:result.moved.length+' discarded items';
    report('Moved '+label+' to '+updatedTo.title+' ('+t('localFiles.folder.recycle')+').');
   }
  }
  return result.mode==='drafts'
   ?{
     mode:'drafts',
     fromSession:formatSession(updatedFrom),
     toSession:formatSession(updatedTo),
     createdSession:result.createdSession,
     switched,
     moved:result.moved,
     copiedDependencies:result.copiedDependencies,
     drafts:workspace.list()
    }
   :{
     mode:'recycle',
     fromSession:formatSession(updatedFrom),
     toSession:formatSession(updatedTo),
     createdSession:result.createdSession,
     switched,
     moved:result.moved,
     remainingInRecycleBin:result.remainingInRecycleBin
    };
 }
 function askMoveItems(){
  if(!store||!activeSessionId||changingDraft||pendingUiSessionOp||switchingSession)return;
  const recycling=list.folder==='recycle';
  const ids=recycling?[...list.selectedRecycled]:[...list.selectedValues];
  if(!ids.length)return;
  let extraLinked=0;
  if(!recycling){
   const plan=workspace.prepareMove(ids);
   extraLinked=plan.closure.length-plan.selectedIds.length;
  }
  const others=sessionRows.filter(row=>row.id!==activeSessionId);
  const prompt=element(root,'dialog',undefined,'nd-window nd-frame3 prompt-dialog move-dialog');
  caption(prompt,'Move to session',()=>prompt.close());
  const content=element(prompt,'div',undefined,'prompt-body');
  const summary=recycling
   ?'Move '+(ids.length===1?'1 discarded item':ids.length+' discarded items')+' to another session’s Recycle Bin:'
   :'Move '+(ids.length===1?workspace.get(ids[0]).name:ids.length+' drafts')+' to:';
  element(content,'p',summary);
  if(extraLinked>0){
   element(content,'p','Includes a copy of '+(extraLinked===1?'1 linked file':extraLinked+' linked files')+' needed by this selection.','move-note');
  }
  const dest=element(content,'select',undefined,'nd-combo');
  dest.setAttribute('aria-label','Destination session');
  for(const row of others){
   const countLabel=row.draftCount===1?'1 draft':row.draftCount+' drafts';
   dest.add(new Option(row.title+' ('+countLabel+' · '+(targetNames[row.target]??row.target)+')',row.id));
  }
  dest.add(new Option('+ New session…','__new__'));
  dest.value=others[0]?.id??'__new__';
  const newBox=element(content,'input',undefined,'nd-sunken');
  newBox.type='text';
  newBox.maxLength=80;
  newBox.value=nextSessionTitle(sessionRows);
  newBox.placeholder='New session name';
  newBox.setAttribute('aria-label','New session name');
  const switchLabel=element(content,'label',undefined,'move-switch');
  const switchBox=element(switchLabel,'input');
  switchBox.type='checkbox';
  element(switchLabel,'span','Switch to destination session');
  function syncDest(){
   const isNew=dest.value==='__new__';
   newBox.hidden=!isNew;
   const chosen=!isNew&&others.find(row=>row.id===dest.value);
   const crossTarget=!!(credentials&&chosen&&chosen.target!==target.value);
   if(crossTarget)switchBox.checked=false;
   switchBox.disabled=crossTarget;
   switchLabel.title=crossTarget?'Stop MCP before switching to a session for another game.':'';
  }
  dest.onchange=()=>{
   syncDest();
   if(!newBox.hidden){newBox.focus();newBox.select();}
  };
  syncDest();
  const buttons=bar(content);
  const submit=()=>{
   const isNew=dest.value==='__new__';
   const title=isNew?newBox.value.trim():undefined;
   if(isNew&&!title){newBox.focus();return;}
   const toSessionId=isNew?undefined:dest.value;
   const switchTo=switchBox.checked&&!switchBox.disabled;
   prompt.close();
   void runUiSessionOp(()=>moveItemsCore({
    ...(recycling?{recycleIds:ids}:{assetIds:ids}),
    ...(isNew?{newSessionTitle:title}:{toSessionId}),
    switchTo,
    fromMcp:false
   })).catch(fail);
  };
  button(buttons,'Move',submit);
  button(buttons,'Cancel',()=>prompt.close());
  newBox.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();submit();}});
  prompt.onclose=()=>prompt.remove();
  prompt.showModal();
  if(!newBox.hidden){newBox.focus();newBox.select();}
  else dest.focus();
 }
 const workspace=createWorkspace({templates,pen,trial,fail,workFolder,petDefaults:currentPetDefaults,auditionSound:playWaveBytes,saveDraft:saveCopy,application:env.application,onPenAction(){selection++;input.cancel();},async recycle(meta,snapshot){
  await bin.add(meta,snapshot);
  await refreshBin();
 },recycleBin:{
  list:()=>bin.list(),
  async restore(id){
   const restoredId=await bin.restore(id,async snap=>{
    const rid=await workspace.recover(snap);
    if(closing)throw Error('The editor closed before the draft was restored.');
    return rid;
   });
   await refreshBin();
   return restoredId;
  },
  async eraseMany(ids){
   const deleted=await bin.eraseMany(ids);
   await refreshBin();
   return deleted;
  },
  async clear(){
   const deleted=await bin.clear();
   await refreshBin();
   return deleted;
  }
 },sessions:store&&{
  async current(){
   const row=sessionRows.find(item=>item.id===activeSessionId)??(await store.list()).find(item=>item.id===activeSessionId);
   return row?{...formatSession(row),target:target.value,draftCount:workspace.list().length}:null;
  },
  async list(){
   await flushSession();
   const rows=await store.list();
   return {activeSessionId,sessions:rows.map(formatSession)};
  },
  create:title=>createNewSessionCore(title,{fromMcp:true}),
  switchTo:(id,options)=>switchSessionCore(id,options),
  rename:(id,title)=>renameSession(id,title),
  remove:(id,options)=>deleteSessionCore(id,options),
  move:options=>moveItemsCore(options)
 },change(event,id){
  showZoom();
  if(event==='running'){
   if(!bulkUpdating){list.select(id);select();}
   return;
  }
  if(event==='added'){list.add(workspace.get(id));scheduleSave();}
  if(event==='updated'){
   const asset=workspace.get(id);
   list.update(asset);
   scheduleSave();
   if(!bulkUpdating&&list.value===id){
    controls(!end.hidden);
    if(asset.kind==='sound'||asset.kind==='music'){
     tracks.replaceChildren();
     for(const clip of recordings(asset))tracks.add(new Option(clip.name));
    }
    report('Updated '+asset.name+' ('+id+').');
   }
   return;
  }
  if(event==='moved'){
   list.remove(id);
   return;
  }
  if(event==='removed'){
   const selected=list.value===id;
   list.remove(id);
   scheduleSave();
   if(selected&&!bulkUpdating){select(true);report('Moved to '+t('localFiles.folder.recycle')+'. '+t('localFiles.note.recycle'));}
   else if(!bulkUpdating)controls(!end.hidden);
   return;
  }
  const changed=list.value!==id;
  if(!bulkUpdating)list.select(id);
  if(!bulkUpdating&&(event==='added'||changed))select(event!=='placed',openingFile);
  const asset=workspace.get(id);
  if(bulkUpdating)return;
  if(asset.previewOnly&&event!=='placed')report(asset.name+' is open for preview only. Choose an original template to edit or export.');
  else if(event==='review')report('Review '+asset.name+' and choose Install to keep it.');
  else if(event==='added')report('Selected '+asset.name+'.');
  else if(event==='placed'&&changed)report('Showing '+asset.name+' in the test pen.');
 }});
 workspace.setTarget(target.value);
 list.setTarget(target.value);
 target.onchange=()=>{
  workspace.setTarget(target.value);
  list.setTarget(target.value);
  env.storage?.setItem(preference,target.value);
  scheduleSave();
  report('Exports use '+targetNames[target.value]+'. Install adds a copy to Reframed.');
 };
 const input=penInput(canvas,{
  selected:selectedDraft,
  place:workspace.place,fail
 });
 const server=editorConnection({tools:workspace.tools,invoke:(...args)=>serializeSessionOp(async()=>{
  const [name,params,signal]=args;
  if(closing)throw Error('The editor is closing.');
  if(signal?.aborted)throw Error('The editor session ended.');
  report('Client requested '+name+'.');
  try{
   const result=await workspace.invoke(name,params,signal);
   if(name==='pen_clear')showZoom();
   return result;
  }
  catch(error){fail(error);throw error;}
 }),disconnected(error){
  connected(null);
  void trial.stop().catch(fail);
  fail(error);
 }});
 function connected(info){
  hideCopy();
  credentials=info;
  workspace.resetMcpSession();
  if(!info){workspace.stopPlayback();workspace.clearUploads();}
  target.disabled=!!info;
  toggle.textContent=info?'Stop MCP':'Start MCP';
  address.value=info?.url??'';
  url.disabled=auth.disabled=config.disabled=!info;
 }
 function askMcpTerms(){
  const prompt=element(root,'dialog',undefined,'nd-window nd-frame3 terms');
  caption(prompt,'Before you start MCP',()=>prompt.close()).id='mcp-terms-title';
  prompt.setAttribute('aria-labelledby','mcp-terms-title');
  const body=element(prompt,'div',undefined,'nd-scroll');
  element(body,'b','Ask the creator first');
  element(body,'p',"Use your own work or the built-in game assets. Before using someone else's pet, breed, artwork, sound or other creation with generative AI, get their explicit permission for that use.");
  element(body,'p',"A public download or a credit isn't permission. If you're unsure, leave the file out.");
  element(body,'b','What your AI app can see');
  element(body,'p','Your AI app can read open drafts, save copies in File Manager and send files and previews to its provider. Check your draft list before connecting. You approve installations.');
  element(body,'b','What affects the results');
  element(body,'p','The editor uses Petz game data. It has no built-in AI model and does not train on your files. Results depend on the AI model you connect.');
  const choices=element(prompt,'div',undefined,'choices');
  function checkbox(text){
   const label=element(choices,'label');
   const box=element(label,'input');
   box.type='checkbox';
   label.append(text);
   return box;
  }
  const agree=checkbox('I have read and agree to these terms.');
  agree.required=true;
  agree.autofocus=true;
  const remember=checkbox("Don't show this again on this device");
  const buttons=bar(choices);
  const start=button(buttons,'Start MCP',()=>{
   if(agree.checked)prompt.close(remember.checked?'remember':'once');
  });
  start.disabled=remember.disabled=true;
  agree.onchange=()=>{
   start.disabled=remember.disabled=!agree.checked;
   if(!agree.checked)remember.checked=false;
  };
  button(buttons,'Cancel',()=>prompt.close());
  return new Promise(resolve=>{
   prompt.onclose=()=>{prompt.remove();resolve(prompt.returnValue);};
   prompt.showModal();
  });
 }
 async function toggleMcp(){
  toggle.disabled=target.disabled=true;
  try{
   if(credentials){
    connected(null);
    await Promise.all([server.stop(),trial.stop()]);
    report('MCP stopped. The previous token has expired.');
   }else{
    const terms='petz.editor.mcpTerms',version='2';
    const approval=env.storage?.getItem(terms)===version?'saved':await askMcpTerms();
    if(!approval||closing||!win.open)return;
    const info=await server.start();
    if(info){
     connected(info);
     report('MCP is running. Use Copy Config to connect your AI app.');
     if(approval==='remember'){
      try{env.storage.setItem(terms,version);}
      catch{report('MCP is running. Petz could not save your choice, so the terms will appear next time.');}
     }
    }
   }
  }finally{toggle.disabled=false;target.disabled=!!credentials;if(win.open&&!closing)toggle.focus();}
 }
 function refresh(){
  active.replaceChildren();
  try{
   for(const entry of installer.entries())active.add(new Option(entry.templateId,entry.templateId));
  }catch{active.add(new Option('Unreadable appearance collection',''));}
  details.hidden=!active.length;
 }
 function silence(){
  playing?.pause();
  if(audioURL)URL.revokeObjectURL(audioURL);
  playing=audioURL=null;
 }
 let selection=0,openingFile=false;
 function select(preview=false,live=false,stage){
  silence();
  const asset=list.value&&workspace.get(list.value),sound=asset?.kind==='sound'||asset?.kind==='music';
  const next=++selection;
  controls(!end.hidden);
  canvas.classList.toggle('turn',asset?.kind==='pet');
  if(preview){
   input.cancel();
   workspace.clear();
   showZoom();
   void trial.stop().then(()=>{
    if(closing||selection!==next||!asset||sound)return;
    if(live&&asset.kind==='pet')return playDraft();
    if(live&&asset.liveTrial)return playDraft().catch(error=>{
     if(closing||selection!==next)return;
     input.show({assetId:asset.assetId});
     report('Showing a still preview. '+error.message);
    });
    input.show({assetId:asset.assetId,...(stage&&stage!=='saved'?{stage}:{})});
   }).catch(fail);
  }
  zoomBar.hidden=sound;
  recordingsBar.hidden=!sound;
  tracks.replaceChildren();
  if(sound)for(const clip of recordings(asset))tracks.add(new Option(clip.name));
 }
 function recordings(asset){
  return asset.kind==='music'?[asset]:readBrowserPetSoundFolder(asset.bytes);
 }
 function playWaveBytes(bytes){
  silence();
  audioURL=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
  playing=new Audio(audioURL);
  playing.muted=muted;
  return playing.play().catch(()=>{});
 }
 function playSound(){
  const clip=recordings(workspace.get(list.value))[tracks.selectedIndex];
  return playWaveBytes(clip.bytes);
 }
 choose.onchange=async()=>{
  const file=choose.files[0];choose.value='';
  if(!file)return;
  try{
   const game=target.value,folder=list.folder;
   const pet=/\.pet$/i.test(file.name),limit=pet?1:16;
   if(file.size>limit*1024*1024)throw Error('Select a file up to '+limit+' MiB.');
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(closing)return;
   if(game!==target.value)throw Error('The game target changed. Open the file again.');
   openingFile=true;
   await workspace.openFile(file.name,bytes,folder);
  }catch(error){fail(error);}finally{openingFile=false;}
 };
 const dispose=()=>{
  win.onclose=null;
  unwatch();
  closeHelp();
  penFrame(null);
  if(gameMenu)gameMenu.inert=wasInert;
  window.removeEventListener('keydown',trialKeys,true);
  window.removeEventListener('keyup',trialKeys,true);
  input.cancel();
  layout.disconnect();
  pen.dispose();
  workspace.clear();
  connected(null);
  void trial.stop().catch(fail);
  void server.stop().catch(()=>{});
  silence();
  if(muted)env.mutePen(false);
  window.removeEventListener('pagehide',dispose);
  win.remove();
 };
 win.onclose=dispose;
 win.onkeydown=win.onkeyup=event=>event.stopPropagation();
 window.addEventListener('pagehide',dispose,{once:true});
 document.body.append(win);
 connected(null);refresh();select();
 if(gameMenu)gameMenu.inert=true;
 window.addEventListener('keydown',trialKeys,true);
 window.addEventListener('keyup',trialKeys,true);
 win.inert=true;
 win.show();
 win.ready=game.assetTrial.open(pen.background).then(async()=>{
  if(snapshot){
   try{
    openingFile=true;
    await workspace.restore(snapshot);
    target.value=snapshot.target;
    list.setTarget(target.value,snapshot.assets.at(-1).kind);
    if(store){
     const meta=await store.create({title:snapshot.assets.at(-1).name.slice(0,80),target:snapshot.target,state:workspace.exportSession()});
     activeSessionId=meta.id;
     attachBin(activeSessionId);
     await refreshSessions();
    }
    await refreshBin();
    report('Opened a copy. Use Save Draft to keep changes.');
   }catch(error){
    await close();
    throw error;
   }finally{openingFile=false;}
  }else if(store){
   try{
    const {meta,state,sessions:rows}=await store.ensureActive(target.value);
    activeSessionId=meta.id;
    sessionRows=rows;
    attachBin(activeSessionId);
    try{
     await hydrateWorkspace(state,'');
    }catch(error){
     fail(error);
    }
    sessionPanel.render(sessionRows,activeSessionId);
    await refreshBin();
    const restoredCount=workspace.list().length;
    if(restoredCount){
     list.select(workspace.list().at(-1).assetId);
     select(true);
     report('Restored '+meta.title+' ('+restoredCount+(restoredCount===1?' draft':' drafts')+').');
    }
   }catch(error){
    fail(error);
    attachBin(null);
    await refreshBin();
   }
  }else{
   attachBin(null);
   await refreshBin();
  }
  win.inert=false;
  list.focus();
 },error=>{win.close();throw error;});
 return win;
}

globalThis.__REFRAMED_ASSET_WORKBENCH__=async env=>{
 const templates=await createEditorTemplates(env),installer=editorInstaller(env,templates);
 const library=editorLibrary(env,installer,templates);
 let win;
 return {
  list:library.list,remove:library.remove,read:library.read,save:library.save,
  async open(entry){
   const snapshot=entry?await library.read(entry):null;
   if(entry&&win?.open)throw Error('Close the open editor before starting another trial.');
   if(!win?.open)win=openEditor(env,templates,installer,library,snapshot);
   await win.ready;
  },
  overrides:installer.overrides
 };
};
