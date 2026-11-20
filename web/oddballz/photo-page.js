import {captureOddballzPhoto,oddballzPhotoPng} from './camera.js';
import {oddballzSurfaceRgba} from './playpen.js';
export function bindOddballzCameraNotice(doc,win){
 const panel=doc.getElementById('odd-camera-notice');
 if(!panel?.showModal)return;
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
  previous=doc.activeElement;message.textContent=text;panel.showModal();ok.focus();
 };
}
// Retail camera command 7 and modeless dialog 614 (11b8:55fa, 11b8:60a0).
export function bindOddballzPhotoPreview(doc,win,world,t,refreshLibrary,{
 capture=captureOddballzPhoto,encode=oddballzPhotoPng,gallery,hasManual=false
}={}){
 const byId=id=>doc.getElementById(id),panel=byId('odd-photo-dialog');
 if(!panel||!win)return;
 const canvas=byId('odd-photo-preview'),message=byId('odd-photo-message'),auto=byId('odd-photo-auto');
 const reshoot=byId('odd-photo-reshoot'),save=byId('odd-photo-save'),prefs=world.scene.creatureProfiles?.toyOptions;
 auto.disabled=!world.retail;
 world.shell.field42c=Number(!!prefs?.get(0x28));
 let current=null,latest=0,writes=0,pendingAuto=null;
 function pendingPhoto(event){event.preventDefault();event.returnValue=true;}
 function notice(key){world.scene.showCameraNotice?.(t(key));}
 function close(){latest++;current=null;if(panel.open)panel.close();}
 function savePhoto(photo){
  if(photo.write)return photo.write;
  photo.png??=encode(photo.surface,photo.palette);
  // Reshoot can start Auto Save while this same preview is still open.
  // Manual Save joins that album write; a failed write stays retryable.
  const write=gallery.save(photo.png,{limit:prefs?.get(0x44)??258});
  photo.write=write;
  if(++writes===1)win.addEventListener?.('beforeunload',pendingPhoto);
  function settled(saved){
   if(--writes===0)win.removeEventListener?.('beforeunload',pendingPhoto);
   if(saved)refreshLibrary?.();else photo.write=null;
  }
  write.then(settled,()=>settled(null));
  return write;
 }
 function preview(photo,focus=reshoot){
  current=photo;
  const {surface}=photo,ctx=canvas.getContext('2d');
  canvas.width=surface.width;canvas.height=surface.height;
  const image=ctx.createImageData(surface.width,surface.height);
  oddballzSurfaceRgba(surface,photo.palette,image.data);ctx.putImageData(image,0,0);
  message.textContent=t('oddballz.photo.prompt');
  save.disabled=false;
  if(!panel.open){auto.checked=Boolean(world.shell.field42c);panel.show();}
  focus.focus();
 }
 async function take(){
  if(!world.crate.out.length){notice('oddballz.cameraEmpty');return;}
  const request=++latest;
  try{
   const photo={surface:capture(world),palette:world.scene.rgb.slice()};
   if(!world.shell.field42c||!world.retail){preview(photo);return;}
   // Reshoot (11b8:628b) replaces DS:838a, the bitmap used by Paint and Save.
   // An already-open dialog can save this shot while the album write is pending.
   const alreadyOpen=panel.open;
   if(alreadyOpen)preview(photo);
   let failure;
   try{
    const saved=await savePhoto(photo);
    if(saved)return;
    failure='oddballz.photo.full';
   }catch{failure='oddballz.photo.writeError';}
   if(request===latest){if(!alreadyOpen)preview(photo);notice(failure);}
  }catch{notice('oddballz.photo.captureError');}
 }
 reshoot.addEventListener('click',take);
 byId('odd-photo-cancel').addEventListener('click',close);
 panel.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();close();return;}
  // Dialog 614's default pushbutton is Reshoot (10009). Windows routes
  // Enter there from the checkbox; HTML only activates the checkbox on Space.
  if(panel.open&&event.target===auto&&event.key==='Enter'&&!event.altKey&&!event.ctrlKey&&!event.metaKey){
   event.preventDefault();reshoot.click();return;
  }
  // Dialog 614 names control 10063 "&Auto Save Photos".
  if(panel.open&&!auto.disabled&&event.altKey&&!event.ctrlKey&&!event.metaKey&&event.key.toLowerCase()==='a'){
   event.preventDefault();
   if(!event.repeat){auto.focus();auto.click();}
  }
 });
 if(!hasManual||!world.retail)byId('odd-photo-help').addEventListener('click',()=>notice('oddballz.photo.helpText'));
 async function commitAutoChoice(value){
  // A manual photo from an older playpen must not reset another tab's choice.
  if(value===world.shell.field42c&&!(pendingAuto?.failed&&pendingAuto.value===value))return;
  const edit=pendingAuto={value,failed:false};
  world.shell.field42c=value;prefs?.set(0x28,value);
  try{edit.failed=(await world.scene.writeToyOptions?.(new Map([[0x28,value]])))===false;}
  catch{edit.failed=true;}
  if(!edit.failed&&pendingAuto===edit)pendingAuto=null;
 }
 save.addEventListener('click',async()=>{
  const photo=current;if(!photo||save.disabled)return;
  void commitAutoChoice(Number(auto.checked));
  close();
  const session=latest;
  if(!world.retail){notice('oddballz.photo.starter');return;}
  try{
   if(await savePhoto(photo))return;
   if(latest===session)preview(photo,save);
   notice('oddballz.photo.full');
  }catch{
   if(latest===session)preview(photo,save);
   notice('oddballz.photo.writeError');
  }
 });
 return take;
}
