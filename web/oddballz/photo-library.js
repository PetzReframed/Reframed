// Use the same Picture Gallery and user-activation-aware download as Petz.
async function openPanel(options){
 const [{createBrowserPictureGalleryPanel},{startBrowserBackupDownload}]=await Promise.all([
  import('../browser-picture-gallery-panel.js'),import('../browser-back-up-now.js')
 ]);
 return createBrowserPictureGalleryPanel({...options,download:file=>startBrowserBackupDownload(options.container.ownerDocument.defaultView,file)});
}

export function bindOddballzPhotoLibrary(doc,win,t,getGallery,createPanel=openPanel){
 const opener=doc.getElementById('oddballz-photos-open'),dialog=doc.getElementById('oddballz-photos');
 if(!opener||!dialog||!win)return ()=>{};
 const status=doc.getElementById('oddballz-photos-status'),close=doc.getElementById('oddballz-photos-close');
 let panel,session=0;
 function dismiss(){
  if(dialog.open)dialog.close();
 }
 close.addEventListener('click',dismiss);
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  session++;panel?.close();panel=null;
  const menu=opener.closest?.('details');
  (menu&&!menu.open?menu.querySelector('summary'):opener).focus();
 });
 opener.addEventListener('click',async()=>{
  if(dialog.open)return;
  const started=++session;
  // A native close event may still be queued when the album is opened again.
  panel?.close();panel=null;
  status.textContent=t('pictureGallery.reading');close.hidden=false;dialog.showModal();
  try{
   const gallery=await getGallery();
   if(started!==session||!dialog.open)return;
   const next=await createPanel({container:dialog,gallery,photoAlbum:true,remove:gallery.remove,i18n:{t},
    onClose:()=>{if(started===session)dismiss();},
    preferences:{
     get:key=>win.localStorage.getItem('oddballz.'+key),
     set:(key,value)=>win.localStorage.setItem('oddballz.'+key,value)
    }});
   if(started!==session||!dialog.open)return;
   panel=next;status.textContent='';close.hidden=true;
   await panel.open();
  }catch(error){
   if(started===session&&dialog.open){status.textContent=t('pictureGallery.failed',{message:String(error?.message??error)});close.hidden=false;}
  }
 });
 opener.hidden=false;
 return ()=>panel?.refresh();
}
