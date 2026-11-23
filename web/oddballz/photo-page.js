import {captureOddballzPhoto,oddballzCameraSubject,oddballzPhotoPng,oddballzPhotoRgb} from './camera.js';
import {oddballzUnitsOut} from './units.js';
import {oddballzSurfaceRgba,createOddballzSurface,drawOddballzFrame} from './playpen.js';
import {oddballzLocalPreferences} from './storage.js';
import {tagOddballzPhoto} from './name-tags.js';
import {createBrowserPhotoFormatSettings,createBrowserPhotoDialogControls,BROWSER_PHOTO_DIALOG} from '../shared/browser-photo-options.js';
import {encodePhotoRgbPng} from '../shared/browser-photo-encoding.js';
import {bindBrowserPostcardWindow,browserPostcardPicture,drawBrowserPostcardPicture} from '../shared/browser-postcards.js';
// The Photo window's pictures, which both games show (owner, 2026-11-22: "Put the postcards assets and camera icon (in
// the camera UI) as shared assets"): bitmaps of Petz 5's program, which the bundle carries as items read on demand
// (tools/oddballz/assets/bundle.py PHOTO_PICTURES): the camera picture of the window's left box, the Postcards
// window's picture and its four postcards. oddballzPhotoPictures(bundle): null for a bundle without them (an earlier
// one, or one built without the Petz 5 tree), else a function that reads them once, when the window first opens, and
// answers {camera, window, postcards}, each {width, height, rgb}.
const PHOTO_ITEMS=Object.freeze(['photo/camera','photo/postcard-window','photo/postcards/1','photo/postcards/2','photo/postcards/3','photo/postcards/4']);
export function oddballzPhotoPictures(bundle){
 const files=bundle?.manifest?.files;
 if(!files||!PHOTO_ITEMS.every(name=>Object.hasOwn(files,name)))return null;
 let pending=null;
 return()=>pending??=Promise.all(PHOTO_ITEMS.map(async name=>browserPostcardPicture(await bundle.file(name))))
  .then(([camera,window,...postcards])=>({camera,window,postcards}),error=>{pending=null;throw error;});
}
// Why a browsed picture was not taken, in the words of Petz 5's picture picker; the last is its string 0x20a3.
const POSTCARD_REFUSALS=Object.freeze({unreadable:'picturePicker.unreadable',size:'picturePicker.sizeLimit',dimensions:'picturePicker.dimensionsLimit',animated:'picturePicker.animated',large:'oddballz.postcards.large'});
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
// 2026-11-21).
// Name tags (owner, 2026-11-22; both games' box, unticked at first): ticked, the photo has the creature's name tag
// (name-tags.js), whatever Options > Draw name tags on Oddballz says.
// The window is Petz 5's (owner, 2026-11-22: "It should match"): every control stands at its place in the layout both
// games share (shared/browser-photo-options.js's BROWSER_PHOTO_DIALOG; the dressed dialog gives the places:
// classic-dialogs.js), with Petz 5's buttons under Oddballz's names (index.html):
// - Take Another Photo is Reshoot (11b8:628b), under Petz 5's name for the same thing;
// - Take Next Oddballz Photo and Take All Oddballz Photo (Petz 5's Take Other Petz Photo and Take Both Petz Photo, by
//   the names they take when more than two animals can be out) are disabled: one creature is out at a time, as Petz 5
//   disables its two with fewer than two pets (417d50 WM_INITDIALOG);
// - Postcards opens the Postcards window over this one for the photo shown (shared/browser-postcards.js: Petz 5's own is
//   the original program's dialog 225, which Oddballz cannot run; the port's does what that procedure does). A photo
//   over 432 by 306 pixels gives Petz 5's message instead. Save keeps the postcard in the Picture Gallery as a photo is
//   kept (the next oddz<n>.jxl, up to the photo limit; nothing in the Starter), and then closes the window. It asks for
//   no name, as Petz 5 Reframed's does not, and hands nothing to the computer (owner, 2026-11-22: "the user can just
//   grab from gallery"; Petz 5 Reframed's does the same since that day). This dialog is hidden while that window is open,
//   as Petz 5's is;
// - the frame at the left has the camera picture Petz 5's has (bitmap 234 of its program, 41a0a0).
// pictures: oddballzPhotoPictures(bundle), which reads the camera picture and the postcards when the window first
// opens. Without it (a bundle that has none), or when they cannot be read, the window still works: the frame has
// Oddballz's own camera, the camera button as the Shelf's picture has it (frame ShlfA inside the rectangle of
// Shlf_Button4A), and Postcards stays disabled and says so in its tooltip.
export function bindOddballzPhotoPreview(doc,win,world,t,refreshLibrary,{
 capture=captureOddballzPhoto,encode=oddballzPhotoPng,gallery,photoOptions=null,openGallery=null,pictures=null
}={}){
 const byId=id=>doc.getElementById(id),panel=byId('odd-photo-dialog');
 if(!panel||!win)return;
 const canvas=byId('odd-photo-preview'),message=byId('odd-photo-message'),camera=byId('odd-photo-camera'),postcards=byId('odd-photo-postcards');
 const reshoot=byId('odd-photo-reshoot'),prefs=world.scene.creatureProfiles?.toyOptions;
 const controls=createBrowserPhotoDialogControls({photoFormat:photoOptions,i18n:{t},gallery:openGallery,places:BROWSER_PHOTO_DIALOG.places})(doc);
 if(controls)canvas.parentNode.append(controls);
 if(postcards)postcards.title=t('oddballz.photo.postcards.why');
 // The Shelf's camera, for a window without the shared pictures: drawn when the dialog opens, in the colours shown
 // then. A bundle whose Shelf lacks the frames leaves the frame empty.
 function cameraPicture(){
  if(!camera?.getContext)return;
  try{
   const shelf=world.scene.shelf,base=shelf.named('ShlfA'),button=shelf.named('Shlf_Button4A');
   const surface=createOddballzSurface(button.right-button.left,button.bottom-button.top);
   drawOddballzFrame(surface,base,base.left-button.left,base.top-button.top);
   camera.width=surface.width;camera.height=surface.height;
   const ctx=camera.getContext('2d'),image=ctx.createImageData(surface.width,surface.height);
   oddballzSurfaceRgba(surface,world.scene.shown??world.scene.rgb,image.data);ctx.putImageData(image,0,0);
  }catch(error){globalThis.console?.warn('The Oddballz Photo dialog has no camera picture.',error);}
 }
 let current=null,writes=0;
 function pendingPhoto(event){event.preventDefault();event.returnValue=true;}
 function notice(key){world.scene.showCameraNotice?.(t(key));}
 function close(){current=null;if(panel.open)panel.close();}
 function keep(bytes){
  const write=gallery.save(bytes,{limit:prefs?.get(0x44)??258});
  if(++writes===1)win.addEventListener?.('beforeunload',pendingPhoto);
  const settled=()=>{if(--writes===0)win.removeEventListener?.('beforeunload',pendingPhoto);};
  write.then(settled,settled);
  return write;
 }
 // The Postcards window's Save: the postcard is kept as a photo is. false leaves the window open.
 async function keepPostcard(card){
  if(!world.retail){notice('oddballz.photo.starter');return false;}
  let failure;
  try{
   if(await keep(encodePhotoRgbPng(card))){refreshLibrary?.();return true;}
   failure='oddballz.photo.full';
  }catch{failure='oddballz.photo.writeError';}
  notice(failure);return false;
 }
 // The shared pictures, read once: the camera picture in its frame, and Postcards from then on.
 let shared=null,hidden=false;
 function sharedPictures(){
  if(shared)return;
  pictures().then(set=>{
   if(shared)return;
   shared=set;drawBrowserPostcardPicture(camera,set.camera);
   const part=name=>byId('odd-postcard-'+name),dialog=part('dialog');
   if(!dialog?.show||!postcards)return;
   const open=bindBrowserPostcardWindow({elements:{dialog,picture:part('picture'),previous:part('previous'),next:part('next'),choices:[0,1,2].map(at=>part('choice-'+at)),card:part('card'),
    browse:part('browse'),file:part('file'),save:part('save'),cancel:part('cancel'),up:part('up'),right:part('right'),left:part('left'),down:part('down')},
    pictures:set,save:keepPostcard,refused:reason=>notice(POSTCARD_REFUSALS[reason]),named:index=>t('oddballz.postcards.choice',{number:index+1}),
    // The Photo dialog comes back as it was, with the photo it has, however the Postcards window closed.
    closed(){hidden=false;if(current){panel.show();postcards.focus();}}});
   postcards.disabled=false;postcards.title='';
   // The Photo dialog is hidden while the Postcards window is open, as Petz 5 hides its own (417d50, ShowWindow 0).
   postcards.addEventListener('click',()=>{
    if(!current)return;
    if(!open(oddballzPhotoRgb(current.surface,current.palette))){notice('oddballz.postcards.large');return;}
    hidden=true;panel.close();
   });
  },error=>{globalThis.console?.warn('The Oddballz Photo dialog has no shared pictures.',error);cameraPicture();});
 }
 function preview(photo){
  current=photo;
  const {surface}=photo,ctx=canvas.getContext('2d');
  canvas.width=surface.width;canvas.height=surface.height;
  const image=ctx.createImageData(surface.width,surface.height);
  oddballzSurfaceRgba(surface,photo.palette,image.data);
  if(surface.rgba)image.data.set(surface.rgba); // a photo with its name tag
  // A Transparent photo shows the dialog where nothing is drawn.
  if(surface.clear)for(let i=0;i<surface.clear.length;i++)if(surface.clear[i])image.data[i*4+3]=0;
  ctx.putImageData(image,0,0);
  message.textContent='';
  // A photo taken while the Postcards window has this dialog hidden is the one it comes back with.
  if(hidden)return;
  if(!panel.open){if(pictures)sharedPictures();else cameraPicture();panel.show();}
  reshoot.focus();
 }
 // Port addition (units.js; owner, 2026-11-23): with two or more out, Take Next Oddballz Photo takes the creature
 // after the one shown, in the order they came out and round again, and Take All Oddballz Photo takes them all in
 // one photo, as Petz 5's two buttons do for its pets. Take Another Photo repeats what is shown. The camera button
 // takes the creature the hand last took, else the first out (camera.js oddballzCameraSubject).
 const next=byId('odd-photo-next'),all=byId('odd-photo-all');
 let shownCat=null,shownAll=false;
 function several(){
  const out=oddballzUnitsOut(world);
  if(next)next.disabled=out.length<2;if(all)all.disabled=out.length<2;
  return out.length>1?out:null;
 }
 function choose(which){
  const out=several();
  if(!out)return null;
  if(which==='all'||(which!=='next'&&panel.open&&shownAll))return {all:true};
  const shown=out.find(unit=>unit.cat===shownCat);
  if(which==='next')return {subject:out[(out.indexOf(shown)+1)%out.length]};
  return {subject:panel.open&&shown?shown:oddballzCameraSubject(world)};
 }
 async function take(which){
  if(!world.crate.out.length){notice('oddballz.cameraEmpty');return;}
  let photo;
  const chosen=choose(which);
  try{
   // Reshoot (11b8:628b) replaces DS:838a, the bitmap the dialog paints.
   photo={surface:capture(world,{toys:photoOptions?.toys!==false,background:photoOptions?.background===true,transparent:photoOptions?.transparent===true,...(photoOptions?.nameTags===true&&{nameTags:true}),...chosen}),palette:(world.scene.shown??world.scene.rgb).slice()};
   shownAll=chosen?.all===true;shownCat=chosen?.subject?.cat??null;
   tagOddballzPhoto(doc,photo.surface,photo.palette);
   preview(photo);
  }catch{notice('oddballz.photo.captureError');return;}
  if(!world.retail){message.textContent=t('oddballz.photo.starter');return;}
  let failure;
  try{
   if(await keep(encode(photo.surface,photo.palette))){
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
 next?.addEventListener('click',()=>take('next'));all?.addEventListener('click',()=>take('all'));
 panel.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();close();}
 });
 return take;
}
