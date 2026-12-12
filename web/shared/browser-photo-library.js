// The Picture Gallery of a game whose pictures are only photos, in a dialog of the page (port addition: Oddballz's
// File > Picture Gallery..., ../oddballz/photo-library.js; the Babyz pages' Picture Gallery button, ../babyz/photos.mjs).
// ids: the page's elements, {open, dialog, status, close}: the control that opens the gallery, the dialog that holds
// the shared panel (browser-picture-gallery-panel.js, photoAlbum), its status line and the Close button it shows while
// the panel is not up. preferences: {get(key), set(key, value)}, where the panel keeps its choices under the game's own
// names. The panel and the download are loaded at the first opening.

// Use the same Picture Gallery and user-activation-aware download as Petz.
async function openPanel(options){
 const [{createBrowserPictureGalleryPanel},{startBrowserBackupDownload}]=await Promise.all([
  import('./browser-picture-gallery-panel.js'),import('./browser-back-up-now.js')
 ]);
 return createBrowserPictureGalleryPanel({...options,download:file=>startBrowserBackupDownload(options.container.ownerDocument.defaultView,file)});
}

export function bindBrowserPhotoLibrary(doc,win,t,getGallery,{ids,preferences,createPanel=openPanel}){
 const opener=doc.getElementById(ids.open),dialog=doc.getElementById(ids.dialog);
 if(!opener||!dialog||!win)return ()=>{};
 const status=doc.getElementById(ids.status),close=doc.getElementById(ids.close);
 let panel,session=0,returnTo=null;
 function dismiss(){
  if(dialog.open)dialog.close();
 }
 close.addEventListener('click',dismiss);
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  session++;panel?.close();panel=null;
  const menu=opener.closest?.('details'),back=returnTo;returnTo=null;
  (back??(menu&&!menu.open?menu.querySelector('summary'):opener)).focus();
 });
 // from: the control that asked (the Photo dialog's Gallery button); it gets the focus back at the close.
 async function open(from=null){
  if(dialog.open)return;
  returnTo=from;
  const started=++session;
  // A native close event may still be queued when the album is opened again.
  panel?.close();panel=null;
  status.textContent=t('pictureGallery.reading');close.hidden=false;dialog.show();
  try{
   const gallery=await getGallery();
   if(started!==session||!dialog.open)return;
   const next=await createPanel({container:dialog,gallery,photoAlbum:true,remove:gallery.remove,i18n:{t},
    onClose:()=>{if(started===session)dismiss();},
    preferences});
   if(started!==session||!dialog.open)return;
   panel=next;status.textContent='';close.hidden=true;
   await panel.open();
  }catch(error){
   if(started===session&&dialog.open){status.textContent=t('pictureGallery.failed',{message:String(error?.message??error)});close.hidden=false;}
  }
 }
 opener.addEventListener('click',()=>open());
 opener.hidden=false;
 return Object.assign(()=>panel?.refresh(),{open});
}
