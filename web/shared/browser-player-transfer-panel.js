import {installClassicDialogStyle} from './browser-classic-dialog-style.js';
const responsiveDocuments=new WeakSet();
function installTransferStyle(doc){
 installClassicDialogStyle(doc);if(responsiveDocuments.has(doc))return;
 const sheet=new doc.defaultView.CSSStyleSheet();
 // Match the small-viewport policy without changing native dialogs or desktop controls.
 sheet.replaceSync(`@media(max-width:1055px){
 dialog[data-player-transfer]{font-size:16px;line-height:22px}
 dialog[data-player-transfer] .nd-caption{font-size:16px;line-height:24px;height:auto;min-height:32px;white-space:normal;padding:4px 8px}
 dialog[data-player-transfer] .nd-msg-body{padding:12px;max-width:none}
 dialog[data-player-transfer] p,dialog[data-player-transfer] label{font:inherit;overflow-wrap:anywhere}
 dialog[data-player-transfer] label{display:block}
 dialog[data-player-transfer] input[type=file]{display:block;width:100%;box-sizing:border-box;min-width:0;min-height:44px;font:inherit}
 dialog[data-player-transfer] input::file-selector-button{min-height:44px;font:inherit;white-space:normal}
 dialog[data-player-transfer] select{width:100%;min-height:44px;font:inherit}
 dialog[data-player-transfer] .nd-msg-buttons{flex-wrap:wrap;padding:12px;gap:8px}
 dialog[data-player-transfer] .nd-push,dialog[data-player-transfer] .nd-push:hover:not(:disabled){font:inherit;min-height:44px;height:auto;width:auto;min-width:96px;max-width:100%;padding:10px 12px;white-space:normal;overflow:visible;line-height:22px}
 dialog[data-player-transfer] .nd-msg-buttons .nd-push{flex:1 1 140px;height:auto;width:auto}
 }`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];responsiveDocuments.add(doc);
}

// Restoring the ZIP may need several attempts to match original package bytes.
function askForModFile(container,t,{message,keys},own){
 const doc=container.ownerDocument,dialog=doc.createElement('dialog'),caption=doc.createElement('h2');
 const body=doc.createElement('div'),details=doc.createElement('p'),label=doc.createElement('label'),input=doc.createElement('input');
 const buttons=doc.createElement('div');
 dialog.dataset.playerTransfer='mods';dialog.className='nd-window nd-frame3';
 Object.assign(dialog.style,{width:'420px',maxWidth:'calc(100vw - 24px)',maxHeight:'calc(100dvh - 24px)',overflow:'auto',boxSizing:'border-box'});
 caption.className='nd-caption';caption.id='player-transfer-mod-title';caption.textContent=t('transfer.modFilesTitle');
 dialog.setAttribute('aria-labelledby',caption.id);
 body.className='nd-msg-body';body.style.display='block';details.textContent=message;details.style.whiteSpace='pre-line';
 const packLabel=doc.createElement('label'),pack=doc.createElement('select');
 packLabel.textContent=t('transfer.modPackLabel');packLabel.style.display='block';pack.style.maxWidth='100%';
 for(const key of keys){const option=doc.createElement('option');option.textContent=key;option.value=key;pack.append(option);}
 pack.value=keys[0]??'';packLabel.append(pack);
 label.textContent=t('transfer.modFilesLabel');input.type='file';input.accept='.petzmod';input.style.maxWidth='100%';
 label.append(input);body.append(details,packLabel,label);buttons.className='nd-msg-buttons';dialog.append(caption,body,buttons);container.append(dialog);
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
  own.prompt=dialog;dialog.showModal();(keys.length>1?pack:input).focus();
 });
}

// Page-owned controls preserve a direct user gesture for phone file selection
// and download, including when the File menu runs in the worker. open('backup',made) offers a backup already made (the
// Back up now icon's, once its press can no longer start a download: browser-back-up-now.js) by the same link.
// Both games use this window (petz/native-application-page.js, oddballz/backup-page.js). modal: false opens it beside
// the game instead of over a stopped page (Oddballz: nothing the page opens stops the playpen); a function is asked
// each time the window is shown. titles: the i18n keys
// of the two descriptions and of the sentence for nothing to back up ({backup, restore, none}; otherwise backup.title,
// restore.title and backup.none). onDialog(dialog): told of the
// window's element once it is in the page (a page that orders its windows).
export function createBrowserPlayerTransferPanel({container,backup,restore,i18n,modal=true,titles=null,onDialog=null}){
 const doc=container.ownerDocument,view=doc.defaultView,{t}=i18n;let active=null;
 function open(kind,prepared=null){
  if(!['backup','restore'].includes(kind))return;if(active){(active.prompt??active.dialog).focus();return;}
  installTransferStyle(doc);const previous=doc.activeElement,dialog=doc.createElement('dialog'),caption=doc.createElement('h2'),body=doc.createElement('div'),description=doc.createElement('p'),status=doc.createElement('p'),buttons=doc.createElement('div'),cancel=doc.createElement('button');
  dialog.className='nd-window nd-frame3';dialog.dataset.playerTransfer=kind;Object.assign(dialog.style,{width:'420px',maxWidth:'calc(100vw - 24px)',maxHeight:'calc(100dvh - 24px)',overflow:'auto',boxSizing:'border-box'});caption.className='nd-caption';caption.id='player-transfer-title';caption.textContent=t('action.'+kind);dialog.setAttribute('aria-labelledby',caption.id);body.className='nd-msg-body';body.style.display='block';description.textContent=t(titles?.[kind]??kind+'.title');status.setAttribute('role','status');buttons.className='nd-msg-buttons';cancel.type='button';cancel.className='nd-push';cancel.textContent=t('transfer.close');buttons.append(cancel);body.append(description,status);dialog.append(caption,body,buttons);container.append(dialog);onDialog?.(dialog);
  const own={dialog,url:null,busy:false};active=own;
  const finish=()=>{if(active!==own||own.busy)return;active=null;dialog.close();dialog.remove();if(own.url)view.URL.revokeObjectURL(own.url);if(previous?.isConnected)previous.focus();};
  const show=()=>{if(typeof modal==='function'?modal():modal)dialog.showModal();else dialog.show();};
  cancel.addEventListener('click',finish);dialog.addEventListener('cancel',event=>{event.preventDefault();finish();});show();cancel.focus();
  if(kind==='backup'){
   status.textContent=t('transfer.preparing');
   void Promise.resolve(prepared).then(made=>made??backup()).then(result=>{if(active!==own)return;if(!result){status.textContent=t(titles?.none??'backup.none');return;}own.url=view.URL.createObjectURL(result.file);const link=doc.createElement('a');link.href=own.url;link.download=result.file.name;link.textContent=t('transfer.download');link.className='nd-push';Object.assign(link.style,{display:'inline-block',padding:'8px',margin:'8px 0'});body.append(link);status.textContent=t('transfer.ready');link.focus();}).catch(error=>{if(active===own)status.textContent=error.message;});
  }else{
   const label=doc.createElement('label'),input=doc.createElement('input'),use=doc.createElement('button');label.textContent=t('transfer.file');input.type='file';input.accept='.zip,application/zip';input.style.maxWidth='100%';label.append(input);body.insertBefore(label,status);use.type='button';use.className='nd-push';use.textContent=t('transfer.restoreReload');use.disabled=true;buttons.insertBefore(use,cancel);
   input.addEventListener('change',()=>{use.disabled=!input.files?.length;status.textContent='';});
   use.addEventListener('click',()=>{if(own.busy||!input.files?.length)return;own.busy=true;use.disabled=true;dialog.close();
    // Native close/save prompts must be reachable above the game, outside this
    // browser modal. Failed validation or a cancelled close reopens the picker.
    const requestModFile=options=>askForModFile(container,t,options,own);
    void Promise.resolve().then(()=>restore(input.files[0],{requestModFile})).then(result=>{if(result){own.busy=false;finish();}else{own.busy=false;use.disabled=false;show();use.focus();}}).catch(error=>{own.busy=false;use.disabled=false;status.textContent=error.message;show();use.focus();});});
  }
 }
 return{open};
}
