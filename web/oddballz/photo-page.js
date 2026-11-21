import {captureOddballzPhoto,oddballzPhotoPng} from './camera.js';
import {oddballzSurfaceRgba} from './playpen.js';
import {oddballzLocalPreferences} from './storage.js';
import {createBrowserPhotoFormatSettings,createBrowserPhotoDialogControls} from '../shared/browser-photo-options.js';
// The camera's kept choices: the settings Petz 5's camera uses, under Oddballz's own names in the browser.
export function oddballzPhotoOptions(win){
 const kept=oddballzLocalPreferences(win);
 return createBrowserPhotoFormatSettings({storage:{getItem:kept.get,setItem:kept.set}});
}
export function bindOddballzCameraNotice(doc,win){
 const panel=doc.getElementById('odd-camera-notice');
 if(!panel?.show)return;
 const message=doc.getElementById('odd-camera-notice-text'),ok=doc.getElementById('odd-camera-notice-ok');
 const pending=[];let previous;
 function dismiss(restore=true){
  if(!panel.open)return;
  if(restore&&pending.length){message.textContent=pending.shift();ok.focus();return;}
  pending.length=0;
  panel.close();
  if(restore){
   const focus=previous&&previous!==doc.body&&previous.isConnected!==false&&!previous.closest?.('dialog:not([open])')?
    previous:doc.getElementById('oddballz-playpen');
   focus?.focus();
  }
  previous=null;
 }
 ok.addEventListener('click',()=>dismiss());
 panel.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
 panel.addEventListener('keydown',event=>{
  if(event.key==='Tab'){event.preventDefault();ok.focus();return;}
  if(event.key==='Enter'&&!event.isComposing){event.preventDefault();event.stopPropagation();if(!event.repeat)dismiss();}
 });
 let retired=false;
 win.addEventListener?.('pagehide',()=>{retired=true;dismiss(false);});
 win.addEventListener?.('pageshow',()=>{retired=false;});
 return text=>{
  if(retired)return;
  if(panel.open){if(text!==message.textContent&&!pending.includes(text))pending.push(text);return;}
  // A window over the running game, like every dialog (app.js manageOddballzDialogs): the playpen does not wait for OK.
  previous=doc.activeElement;message.textContent=text;panel.show();ok.focus();
 };
}
// Retail camera command 7 and modeless dialog 614 (11b8:55fa, 11b8:60a0).
// Port change (owner, 2026-11-21), as in Petz 5's Petz Photo dialog (petz/native-photo-dialog.js): every photo is kept.
// Auto Save Photos (toy option 0x28, shell +42c) is no longer read, shown or written: each photo taken is put in the
// album at once (the original's Auto Save step, up to the photo limit, option 0x44) and the dialog shows it, as it did
// with Auto Save off, with Petz 5's line saying that it is in the Picture Gallery. The dialog has no Save or Cancel
// (both stay in the template, not shown: classic-dialogs.js); its close box or Escape closes it and the photo stays
// kept. A full album or a failed write is told by the camera notice. The Starter keeps nothing (its Save answered
// that photos cannot be saved until the purchase): its dialog says so under each photo.
// Background, Toyz, Transparent and Gallery are Petz 5's own controls, built by the code its dialog uses
// (shared/browser-photo-options.js's createBrowserPhotoDialogControls); each box is kept at once by the shared
// settings and applies to the next photo, with Petz 5's meanings (camera.js): Background unticked (as kept at first:
// the original Oddballz photo) leaves the photo on its plain colour and ticked puts the playpen's background behind;
// Toyz unticked leaves the toy out; Transparent, which needs Background unticked, keeps nothing where nothing is
// drawn. Gallery opens the Picture Gallery over this dialog, which stays. The dialog has no Help button (owner,
// 2026-11-21; the template's stays there, not shown). Places, in dialog units: the three boxes in the row of Auto
// Save Photos, in Petz 5's order, and Gallery at Cancel's (the dressed dialog gives them the same: classic-dialogs.js).
export const ODDBALLZ_PHOTO_PLACES=Object.freeze({background:[27,194,60,12],toys:[92,194,40,12],transparent:[137,194,68,12],gallery:[118,176,40,14]});
export function bindOddballzPhotoPreview(doc,win,world,t,refreshLibrary,{
 capture=captureOddballzPhoto,encode=oddballzPhotoPng,gallery,photoOptions=null,openGallery=null
}={}){
 const byId=id=>doc.getElementById(id),panel=byId('odd-photo-dialog');
 if(!panel||!win)return;
 const canvas=byId('odd-photo-preview'),message=byId('odd-photo-message');
 const reshoot=byId('odd-photo-reshoot'),prefs=world.scene.creatureProfiles?.toyOptions;
 const controls=createBrowserPhotoDialogControls({photoFormat:photoOptions,i18n:{t},gallery:openGallery,places:ODDBALLZ_PHOTO_PLACES})(doc);
 if(controls)canvas.parentNode.append(controls);
 let current=null,writes=0;
 function pendingPhoto(event){event.preventDefault();event.returnValue=true;}
 function notice(key){world.scene.showCameraNotice?.(t(key));}
 function close(){current=null;if(panel.open)panel.close();}
 function keep(photo){
  const write=gallery.save(encode(photo.surface,photo.palette),{limit:prefs?.get(0x44)??258});
  if(++writes===1)win.addEventListener?.('beforeunload',pendingPhoto);
  const settled=()=>{if(--writes===0)win.removeEventListener?.('beforeunload',pendingPhoto);};
  write.then(settled,settled);
  return write;
 }
 function preview(photo){
  current=photo;
  const {surface}=photo,ctx=canvas.getContext('2d');
  canvas.width=surface.width;canvas.height=surface.height;
  const image=ctx.createImageData(surface.width,surface.height);
  oddballzSurfaceRgba(surface,photo.palette,image.data);
  // A Transparent photo shows the dialog where nothing is drawn.
  if(surface.clear)for(let i=0;i<surface.clear.length;i++)if(surface.clear[i])image.data[i*4+3]=0;
  ctx.putImageData(image,0,0);
  message.textContent='';
  if(!panel.open)panel.show();
  reshoot.focus();
 }
 async function take(){
  if(!world.crate.out.length){notice('oddballz.cameraEmpty');return;}
  let photo;
  try{
   // Reshoot (11b8:628b) replaces DS:838a, the bitmap the dialog paints.
   photo={surface:capture(world,{toys:photoOptions?.toys!==false,background:photoOptions?.background===true,transparent:photoOptions?.transparent===true}),palette:world.scene.rgb.slice()};
   preview(photo);
  }catch{notice('oddballz.photo.captureError');return;}
  if(!world.retail){message.textContent=t('oddballz.photo.starter');return;}
  let failure;
  try{
   if(await keep(photo)){
    refreshLibrary?.();
    // A newer photo, or a closed dialog, has its own line.
    if(current===photo)message.textContent=t('photo.kept');
    return;
   }
   failure='oddballz.photo.full';
  }catch{failure='oddballz.photo.writeError';}
  notice(failure);
 }
 reshoot.addEventListener('click',take);
 panel.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();close();}
 });
 return take;
}
