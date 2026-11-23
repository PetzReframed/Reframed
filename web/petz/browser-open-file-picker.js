import {createBrowserI18n} from '../shared/browser-i18n.js';
import {installFilePickerStyle,browserCaptionMove,browserDialogInGameArea} from '../shared/browser-classic-dialog-style.js';
import {browserPictureFromPng,browserPictureFromJxl} from './browser-picture-picker.js';
import {canStageBrowserFilename,nativeStorageName} from '../shared/browser-storage-filename.js';
// The page's answer to a native GetOpenFileNameA ({kind:'open-file'}, File >
// Import From): a modal "Open" dialog (the lpstrTitle NULL default) with a
// file input limited to the extensions of the OPENFILENAMEA filter, Open and
// Cancel. Open answers {name,bytes,mtime}; Cancel, Escape or closing answers
// null, the original's cancelled dialog. Names must be ANSI and fit the
// native buffers; nothing is uploaded. With intent.multiple (the Editor's
// Browse, OFN_ALLOWMULTISELECT) several files may be chosen and Open answers
// them as a list in the order the file input gives them.
// Postcards' Browse For Picture (owner 'postcard', 416d20) also offers PNG and JPEG XL
// (port additions): either is answered as <name>.bmp holding the BMP the game writes for
// a photo (browser-picture-picker.js; a JPEG XL file decoded in the picture codec's
// worker), which its OpenDIB 43c990 reads; a BMP is answered unchanged.
export const BROWSER_OPEN_FILE_MAX_BYTES=16*1024*1024;
export function browserOpenFileFilter(filter){
 const parts=String(filter??'').split('\0'),rows=[];
 for(let i=0;i+1<parts.length&&parts[i];i+=2)rows.push({label:parts[i],patterns:parts[i+1].split(';').filter(Boolean)});
 const accept=[...new Set(rows.flatMap(r=>r.patterns).filter(p=>/^\*\.[^*?.]+$/.test(p)).map(p=>p.slice(1).toLowerCase()))];
 return{rows,accept:accept.join(',')};
}
// The dialog opens in the middle of area, the game area (browserDialogInGameArea), and its caption moves it inside it
// (browserCaptionMove).
export function createBrowserOpenFilePicker({container,area=container,i18n=createBrowserI18n()}){
 const doc=container.ownerDocument,{t}=i18n;let active=null;
 function open(intent){
  if(intent?.kind!=='open-file'||active)throw Error('Open file picker requires one active file request.');
  const {rows,accept}=browserOpenFileFilter(intent.filter),pictures=intent.owner==='postcard',previous=doc.activeElement,dialog=doc.createElement('dialog'),title=doc.createElement('h2'),body=doc.createElement('div'),label=doc.createElement('label'),input=doc.createElement('input'),status=doc.createElement('p'),buttons=doc.createElement('div'),use=doc.createElement('button'),cancel=doc.createElement('button');
  installFilePickerStyle(doc);dialog.className='nd-window nd-frame3';dialog.dataset.nativeOpenFile='true';dialog.dataset.nativeFilePicker='file';title.className='nd-caption';title.id='native-open-file-title';title.textContent=intent.title||t('filePicker.open');dialog.setAttribute('aria-labelledby',title.id);body.className='nd-msg-body';body.style.display='block';
  label.textContent=pictures?t('filePicker.pictures'):(rows[0]?t('filePicker.filter',{label:rows[0].label,patterns:rows[0].patterns.join(';')}):t('filePicker.file'));input.type='file';input.multiple=Boolean(intent.multiple);if(pictures)input.accept='.bmp,.png,.jxl,image/bmp,image/png,image/jxl';else if(accept)input.accept=accept;label.append(input);status.setAttribute('role','status');status.textContent=t('filePicker.choose');
  buttons.className='nd-msg-buttons';use.type=cancel.type='button';use.className=cancel.className='nd-push';use.textContent=t('filePicker.open');use.disabled=true;cancel.textContent=t('filePicker.cancel');buttons.append(use,cancel);body.append(label,status);
  // intent.choices (Select Skinz... with enabled mod packs or the player's own skins, File > Local Files...; the
  // latter sets choicesLabel 'local' for the list's label): files the game already holds, offered in a list above
  // the file input. Open then answers {choice:value}; choosing a file from the computer clears the list.
  const choices=Array.isArray(intent.choices)?intent.choices.filter(c=>typeof c?.label==='string'&&typeof c.value==='string').slice(0,64):[],chooser=choices.length?doc.createElement('select'):null;
  if(chooser){const row=doc.createElement('label'),none=doc.createElement('option');row.textContent=t(intent.choicesLabel==='local'?'filePicker.installedLocal':'filePicker.installed');chooser.className='nd-combo';chooser.dataset.filePickerChoices='true';none.value='';none.textContent=t('filePicker.installedNone');chooser.append(none);for(const [index,choice]of choices.entries()){const option=doc.createElement('option');option.value=String(index);option.textContent=choice.label;chooser.append(option);}row.append(chooser);body.prepend(row);}
  dialog.append(title,body,buttons);browserCaptionMove(title,dialog,{area:()=>area});container.append(dialog);
  return new Promise((resolve,reject)=>{active=dialog;let selected=null,version=0;const finish=value=>{if(active!==dialog)return;active=null;version++;dialog.close();dialog.remove();if(previous?.isConnected)previous.focus();resolve(value);};
   chooser?.addEventListener('change',()=>{version++;const choice=choices[Number(chooser.value)];if(chooser.value===''||!choice){selected=null;use.disabled=true;status.textContent=t('filePicker.choose');return;}input.value='';selected={choice:choice.value};status.textContent=choice.label;use.disabled=false;});
   input.addEventListener('change',async()=>{const current=++version;selected=null;use.disabled=true;const files=[...(input.files??[])];if(!files.length)return;if(chooser)chooser.value='';
    try{
     for(const file of files){if(!canStageBrowserFilename(file.name))throw Error(t('filePicker.ansiName'));
      if(file.name.length+12>=Math.min(intent.maxFile??0x200,intent.maxFileTitle||0x200))throw Error(t('filePicker.shorterName'));
      if(file.size>BROWSER_OPEN_FILE_MAX_BYTES)throw Error(t('filePicker.sizeLimit',{size:BROWSER_OPEN_FILE_MAX_BYTES/1024/1024}));}
     if(intent.multiple&&files.map(f=>f.name).join('\0').length+12>=(intent.maxFile??0x200))throw Error(t('filePicker.fewerFiles'));
     status.textContent=t('filePicker.reading');const read=[];for(const file of files){const entry={name:file.name,bytes:new Uint8Array(await file.arrayBuffer()),mtime:file.lastModified},converted=pictures?browserPictureFromPng(entry.bytes,entry.name,i18n)??await browserPictureFromJxl(entry.bytes,entry.name,i18n):null;if(converted){entry.bytes=converted;entry.name=entry.name.slice(0,-4)+'.bmp';}read.push(entry);}if(active!==dialog||current!==version)return;
     status.textContent=read.map(f=>f.name).join(', ');
     for(const entry of read)entry.name=nativeStorageName(entry.name);
     selected=intent.multiple?read:read[0];use.disabled=false;
    }catch(error){if(active===dialog&&current===version)status.textContent=error.message;}});
   use.addEventListener('click',()=>{if(selected)finish(selected);});cancel.addEventListener('click',()=>finish(null));dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null);});
   try{dialog.showModal();browserDialogInGameArea(dialog,()=>area);input.focus();}catch(error){active=null;dialog.remove();reject(error);}
  });
 }
 return{open};
}
