import {smallGameControlsMedia} from './browser-game-area.js';
import {installClassicDialogStyle,browserCaptionMove,browserDialogArea,browserDialogInGameArea} from './browser-classic-dialog-style.js';
import {browserWindowGrip} from './browser-window-resize.js';
import {startBrowserBackupDownload} from './browser-back-up-now.js';
import {browserRefusalText} from './browser-refusal.js';
const responsiveDocuments=new WeakSet();
function installTransferStyle(doc){
 installClassicDialogStyle(doc);if(responsiveDocuments.has(doc))return;
 const sheet=new doc.defaultView.CSSStyleSheet();
 // Match the small-viewport policy without changing native dialogs or desktop controls. On a small screen the window
 // scrolls when its text is taller than the screen (a phone held sideways; the choice of game, its note and the list
 // of what was left out), and the button row stays at its bottom edge, so Download is always on the screen.
 sheet.replaceSync(`${smallGameControlsMedia(doc.defaultView)}{
 dialog[data-player-transfer] .nd-close,dialog[data-player-transfer] .nd-close:hover:not(:disabled){width:44px;height:44px;background-position:18px 18px}
 dialog[data-player-transfer] .nd-caption.nd-has-close{padding-right:52px;min-height:48px}
 dialog[data-player-transfer]{font-size:16px;line-height:22px}
 dialog[data-player-transfer] .nd-caption{font-size:16px;line-height:24px;height:auto;min-height:32px;white-space:normal;padding:4px 8px}
 dialog[data-player-transfer] .nd-msg-body{padding:12px;max-width:none}
 dialog[data-player-transfer] p,dialog[data-player-transfer] label{font:inherit;overflow-wrap:anywhere}
 dialog[data-player-transfer] label{display:block}
 dialog[data-player-transfer] input[type=file]{display:block;width:100%;box-sizing:border-box;min-width:0;min-height:44px;font:inherit}
 dialog[data-player-transfer] input::file-selector-button{min-height:44px;font:inherit;white-space:normal}
 dialog[data-player-transfer] select.nd-combo{width:100%;height:44px;font:inherit;background-position:right 2px center}
 dialog[data-player-transfer] .nd-msg-buttons{flex-wrap:wrap;padding:12px;gap:8px;position:sticky;bottom:0;background:#d4d0c8}
 dialog[data-player-transfer] .nd-push,dialog[data-player-transfer] .nd-push:hover:not(:disabled){font:inherit;min-height:44px;height:auto;width:auto;min-width:96px;max-width:100%;padding:10px 12px;white-space:normal;overflow:visible;line-height:22px}
 dialog[data-player-transfer] .nd-msg-buttons .nd-push{flex:1 1 140px;height:auto;width:auto}
 }`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];responsiveDocuments.add(doc);
}

// Restoring the ZIP may need several attempts to match original package bytes.
function askForModFile(container,t,{message,keys},own,area){
 const doc=container.ownerDocument,dialog=doc.createElement('dialog'),caption=doc.createElement('h2');
 const body=doc.createElement('div'),details=doc.createElement('p'),label=doc.createElement('label'),input=doc.createElement('input');
 const buttons=doc.createElement('div');
 dialog.dataset.playerTransfer='mods';dialog.className='nd-window nd-frame3';
 Object.assign(dialog.style,{width:'420px',maxWidth:'calc(100vw - 24px)',maxHeight:'calc(100dvh - 24px)',overflow:'auto',boxSizing:'border-box'});
 caption.className='nd-caption';caption.id='player-transfer-mod-title';caption.textContent=t('transfer.modFilesTitle');
 dialog.setAttribute('aria-labelledby',caption.id);
 body.className='nd-msg-body';body.style.display='block';details.textContent=message;details.style.whiteSpace='pre-line';
 const packLabel=doc.createElement('label'),pack=doc.createElement('select');
 packLabel.textContent=t('transfer.modPackLabel');packLabel.style.display='block';pack.className='nd-combo';pack.style.maxWidth='100%';
 for(const key of keys){const option=doc.createElement('option');option.textContent=key;option.value=key;pack.append(option);}
 pack.value=keys[0]??'';packLabel.append(pack);
 label.textContent=t('transfer.modFilesLabel');input.type='file';input.accept='.petzmod';input.style.maxWidth='100%';
 label.append(input);body.append(details,packLabel,label);buttons.className='nd-msg-buttons';dialog.append(caption,body,buttons);browserCaptionMove(caption,dialog,{area:()=>browserDialogArea(doc,area)});container.append(dialog);
 return new Promise(resolve=>{
  const finish=value=>{own.prompt=null;dialog.close();dialog.remove();resolve(value);};
  function button(key,action){
   const b=doc.createElement('button');b.type='button';b.className='nd-push';b.textContent=t(key);
   b.addEventListener('click',action);buttons.append(b);return b;
  }
  const verify=button('transfer.verifyModFiles',()=>{if(pack.value&&input.files?.length)finish({key:pack.value,file:input.files[0]});});
  verify.disabled=true;input.addEventListener('change',()=>{verify.disabled=!pack.value||!input.files?.length;});
  pack.addEventListener('change',()=>{input.value='';verify.disabled=true;});
  button('transfer.filesOnly',()=>finish({filesOnly:true}));button('transfer.cancel',()=>finish(null));
  dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null);});
  own.prompt=dialog;dialog.showModal();browserDialogInGameArea(dialog,area);(keys.length>1?pack:input).focus();
 });
}

// What a press of Download does, for Backup's window below and for the backup reminder (browser-backup-reminder.js):
// press() makes the backup (backup(): {file, said?, notes?, notesTitle?}, or nothing for nothing to back up) and starts
// its download, or starts the download of a made file that is kept (the comment below says when one is). status: the
// element whose text says how it went. none: the i18n key for nothing to back up. prepared: {file}, a backup already
// made. live(): whether the caller's window is still open (a result that comes after it closed is dropped).
// working(on): the backup is being made (true) or no longer (false): the caller disables and enables its controls.
// listed(result): a made result, before its file is given (the window lists its notes). started(): a download has
// started. forget() drops a kept file (the window's choice of game changed). A failure is said in the window's words
// (browser-refusal.js browserRefusalText), as is a restore's in Restore's status line.
export function browserBackupDownloadFlow({view,t,status,backup,download=startBrowserBackupDownload,none='backup.none',prepared=null,live=()=>true,working=()=>{},listed=()=>{},started=()=>{}}){
 let made=prepared?.file??null,said=null;
 if(made)status.textContent=t('transfer.ready');
 const give=pressed=>{if(download(view,made,pressed)){made=null;status.textContent=(said?said+' ':'')+t('transfer.started');started();}else status.textContent=said?said+' '+t('transfer.press'):t('transfer.ready');};
 function press(){
  if(made){give(true);return;}
  working(true);status.textContent=t('transfer.preparing');
  const current=()=>{if(!live())return false;working(false);return true;};
  void Promise.resolve().then(backup).then(result=>{
   if(!current())return;if(!result){status.textContent=t(none);return;}
   listed(result);
   if(!result.file){status.textContent=result.said??t(none);return;}
   made=result.file;said=result.said??null;give(false);
  }).catch(error=>{if(current())status.textContent=browserRefusalText(error,t);});
 }
 return{press,forget(){made=null;}};
}

// Page-owned controls preserve a direct user gesture for phone file selection
// and download, including when the File menu runs in the worker.
// Backup's one bottom button is "Download", an ordinary push button. Nothing is made when the
// window opens or when the game's choice changes: a press of Download makes the backup (the button
// and the choice are disabled and the status line says so meanwhile) and then starts its download (download(view,
// file, pressed): browser-back-up-now.js startBrowserBackupDownload, a link the page presses itself). A browser lets a
// page start a download only for some seconds after a press (user activation); when making the backup took longer
// (navigator.userActivation says the activation is over), the download is not started: the made file is kept, the
// status line says to press Download, and that press, a new activation, starts it in the press itself (pressed: true,
// nothing is asked of the browser first) without making it again. A browser that does not report its activation is
// taken to allow the download. Each later press makes a new backup. With nothing to back up or after
// a failure the line says why and Download can be pressed again. open('backup',made) offers a backup already made (the
// Backup now icon's, once its press could no longer start a download) the same way: its first press downloads it.
// The window stays open after a download and closes by its caption's close box (named "Close") or Escape. Restore is
// as it was: "Restore and reload" and "Close", no close box.
// Each window is moved by its caption and opens in the middle of the game area (area(): the game area's element;
// browser-classic-dialog-style.js browserDialogInGameArea), not of the browser window. Both have the port windows'
// size grip (browser-window-resize.js), down to their opening size; the row of buttons stays at the bottom edge.
// The question for a mod pack's files during a restore keeps its size, as a picker does.
// Both games use this window (petz/native-application-page.js, oddballz/backup-page.js). modal: false opens it beside
// the game instead of over a stopped page (Oddballz: nothing the page opens stops the playpen); a function is asked
// each time the window is shown. titles: the i18n keys
// of the two descriptions and of the sentence for nothing to back up ({backup, restore, none}; otherwise backup.title,
// restore.title and backup.none). onDialog(dialog): told of the
// window's element once it is in the page (a page that orders its windows).
// choice(doc, changed): a game's choice in Backup's window, {element, select, note()} (note: the sentence under it,
// '' for none), which calls changed() when the player changes it. Both games give the same drop-down
// (browser-game-files.js: Petz 5's Reframed, Petz 5 or Petz 4, Oddballz's Reframed or Original); a page that gives
// none has no such row.
export function createBrowserPlayerTransferPanel({container,backup,restore,i18n,modal=true,titles=null,onDialog=null,choice=null,area=null,download=startBrowserBackupDownload}){
 const doc=container.ownerDocument,view=doc.defaultView,{t}=i18n;let active=null;
 function open(kind,prepared=null){
  if(!['backup','restore'].includes(kind))return;if(active){(active.prompt??active.dialog).focus();return;}
  installTransferStyle(doc);const previous=doc.activeElement,dialog=doc.createElement('dialog'),caption=doc.createElement('h2'),body=doc.createElement('div'),description=doc.createElement('p'),status=doc.createElement('p'),buttons=doc.createElement('div'),cancel=doc.createElement('button');
  dialog.className='nd-window nd-frame3';dialog.dataset.playerTransfer=kind;Object.assign(dialog.style,{width:'420px',maxWidth:'calc(100vw - 24px)',maxHeight:'calc(100dvh - 24px)',overflow:'auto',boxSizing:'border-box'});caption.className='nd-caption';caption.id='player-transfer-title';caption.textContent=t('action.'+kind);dialog.setAttribute('aria-label',caption.textContent);body.className='nd-msg-body';body.style.display='block';description.textContent=t(titles?.[kind]??kind+'.title');status.setAttribute('role','status');buttons.className='nd-msg-buttons';cancel.type='button';
  if(kind==='backup'){caption.className='nd-caption nd-has-close';caption.style.position='relative';cancel.className='nd-close';cancel.tabIndex=-1;cancel.setAttribute('aria-label',t('transfer.close'));caption.append(cancel);}
  else{cancel.className='nd-push';cancel.textContent=t('transfer.close');buttons.append(cancel);}
  body.append(description,status);dialog.append(caption,body,buttons);browserCaptionMove(caption,dialog,{area:()=>browserDialogArea(doc,area),buttons:[cancel]});
  buttons.dataset.windowFooter='true';browserWindowGrip(dialog,{area:()=>browserDialogArea(doc,area)});container.append(dialog);onDialog?.(dialog);
  const own={dialog,busy:false},place=()=>{browserDialogInGameArea(dialog,area);};active=own;view.addEventListener?.('resize',place);
  const finish=()=>{if(active!==own||own.busy)return;active=null;view.removeEventListener?.('resize',place);dialog.close();dialog.remove();if(previous?.isConnected)previous.focus();};
  const show=()=>{if(typeof modal==='function'?modal():modal)dialog.showModal();else dialog.show();place();};
  cancel.addEventListener('click',finish);dialog.addEventListener('cancel',event=>{event.preventDefault();finish();});show();
  if(kind==='backup'){
   const get=doc.createElement('button');get.type='button';get.className='nd-push';get.textContent=t('transfer.download');buttons.append(get);get.focus();
   // A game's choice of what the download is made for (browser-game-files.js), under the description with
   // its note; a backup already made has none. Changing it makes nothing: a file made for the other choice and what
   // was said of it go, and the next press of Download makes the file for the new one. A result may say its own line
   // (said), give no file, and list lines under a title (notes, notesTitle: what was left out and why).
   // The flow keeps a made file whose download the browser did not let start, which the next press downloads (browserBackupDownloadFlow).
   const flow=browserBackupDownloadFlow({view,t,status,backup,download,none:titles?.none??'backup.none',prepared,live:()=>active===own,
    working:on=>{get.disabled=on;if(chosen)chosen.select.disabled=on;if(on)listed.hidden=true;else get.focus();},
    listed:result=>{if(result.notes?.length){heading.textContent=result.notesTitle??'';list.replaceChildren(...result.notes.map(text=>{const item=doc.createElement('li');item.textContent=text;return item;}));listed.hidden=false;}}});
   const noted=()=>{note.textContent=chosen.note();note.hidden=!note.textContent;};
   const chosen=prepared?null:choice?.(doc,()=>{flow.forget();status.textContent='';listed.hidden=true;noted();})??null,note=doc.createElement('p'),listed=doc.createElement('div'),heading=doc.createElement('p'),list=doc.createElement('ul');
   note.hidden=listed.hidden=true;listed.dataset.transferNotes='true';Object.assign(list.style,{margin:'4px 0 0',paddingLeft:'18px',maxHeight:'120px',overflowY:'auto'});heading.style.margin='0';listed.append(heading,list);
   if(chosen){body.insertBefore(chosen.element,status);body.insertBefore(note,status);body.append(listed);noted();}
   get.addEventListener('click',()=>{if(get.disabled||active!==own)return;flow.press();});
  }else{
   const label=doc.createElement('label'),input=doc.createElement('input'),use=doc.createElement('button');label.textContent=t('transfer.file');input.type='file';input.accept='.zip,application/zip';input.style.maxWidth='100%';label.append(input);body.insertBefore(label,status);use.type='button';use.className='nd-push';use.textContent=t('transfer.restoreReload');use.disabled=true;buttons.insertBefore(use,cancel);cancel.focus();
   input.addEventListener('change',()=>{use.disabled=!input.files?.length;status.textContent='';});
   use.addEventListener('click',()=>{if(own.busy||!input.files?.length)return;own.busy=true;use.disabled=true;dialog.close();
    // Native close/save prompts must be reachable above the game, outside this
    // browser modal. Failed validation or a cancelled close reopens the picker.
    const requestModFile=options=>askForModFile(container,t,options,own,area);
    void Promise.resolve().then(()=>restore(input.files[0],{requestModFile})).then(result=>{if(result){own.busy=false;finish();}else{own.busy=false;use.disabled=false;show();use.focus();}}).catch(error=>{own.busy=false;use.disabled=false;status.textContent=browserRefusalText(error,t);show();use.focus();});});
  }
 }
 return{open};
}
