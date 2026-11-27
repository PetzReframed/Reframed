import {createOddballzEggInfo} from './egg-info.js';
import {oddballzPackedPalette} from './playpen.js';
import {guardPendingEggWrite} from './egg-profile-page.js';
const canWriteEggInfo=scene=>typeof scene.writeEggInfo==='function'&&scene.canWriteEggInfo?.()!==false;

// Dialog 602 is a modal dialog of the original, opened from inside its timer handler (11b0:286e); the dialog's message
// loop still delivers the timer, so the playpen runs on under it. Here it is a window over the running game (app.js
// manageOddballzDialogs: no menu or window stops the game). Its shell command is consumed
// before the browser starts its asynchronous resource read.
export function bindOddballzEggInfo(doc,world,t,loadData,createBook=createOddballzEggInfo){
 const get=id=>doc.getElementById('egg-info-'+id);
 const dialog=get('dialog');
 if(!dialog||!world.scene.eggInfoAvailable)return ()=>false;
 const form=dialog.querySelector('form'),fields=get('fields'),identity=get('identity');
 const title=get('title'),status=get('status'),name=get('name'),age=get('age'),breed=get('breed');
 const notes=get('notes'),description=get('description'),prev=get('prev'),next=get('next'),ok=get('ok'),cancel=get('cancel');
 const helpButton=get('help');
 const art=get('art'),artError=get('art-error'),canvas=get('portrait'),win=doc.defaultView;
 let artRequest=0,artUrl,portraitTimer=null,portraitTick=null,portraitLoad=null,suspended=false;
 let portraitWork=null;
 function syncPortraitTimer(){
  if(!portraitTick||doc.hidden||suspended){
   if(portraitTimer!==null){win.clearInterval(portraitTimer);portraitTimer=null;}
  }else if(portraitTimer===null)portraitTimer=win.setInterval(portraitTick,30);
 }
 function clearArt(){
  artRequest++;
  portraitLoad?.abort();portraitLoad=null;
  portraitWork=null;
  portraitTick=null;syncPortraitTimer();
  if(canvas&&!canvas.hidden){canvas.hidden=true;canvas.width=0;}
  if(!art)return;
  art.hidden=true;artError.hidden=true;
  if(artUrl){art.removeAttribute('src');URL.revokeObjectURL(artUrl);artUrl=undefined;}
 }
 async function showArt(page){
  clearArt();
  if(suspended||!art)return;
  const request=artRequest;
  try{
   if(canvas&&page.portraitDisplay){
    if(doc.hidden){portraitWork='deferred';return;}
    portraitWork='loading';
    portraitLoad=new AbortController();
    const display=await page.portraitDisplay(portraitLoad.signal);
    if(request!==artRequest)return;
    portraitWork=null;
    if(!display)return;
    if(doc.hidden){clearArt();portraitWork='deferred';return;}
    const {width,height,palette,frames}=display;
    if(!frames.length)return;
    if(palette.length!==768||frames.some(frame=>frame.width<width||frame.height!==height||frame.pixels.length<frame.width*height))
     throw Error('Invalid Egg Info portrait frame.');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height);
    const colours=oddballzPackedPalette(palette);
    const output=new Uint32Array(image.data.buffer,image.data.byteOffset,width*height);
    let index=0;
    canvas.hidden=false;
    // 11b8:3c2d advances *before* painting on each delivered game timer.
    portraitTick=()=>{
     if(request!==artRequest||doc.hidden)return;
     index=(index+1)%frames.length;
     const frame=frames[index];
     for(let y=0,p=0;y<height;y++){
      const row=y*frame.width;
      for(let x=0;x<width;x++)output[p++]=colours[frame.pixels[row+x]];
     }
     ctx.putImageData(image,0,0);
    };
    syncPortraitTimer();
    return;
   }
   if(!page.picture)return;
   const bytes=await page.picture();
   if(request!==artRequest)return;
   artUrl=URL.createObjectURL(new Blob([bytes],{type:'image/bmp'}));
   art.src=artUrl;art.hidden=false;
  }catch{if(request===artRequest){portraitWork=null;artError.hidden=false;}}
 }
 let opening=null,session=null,returnFocus=null,saving=false;
 name.maxLength=127;

 function render(){
  const page=session.page;
  showArt(page);
  const writable=canWriteEggInfo(world.scene);
  status.textContent=writable?'':t('oddballz.eggInfo.saveUnavailable');title.textContent=page.title;
  fields.hidden=false;identity.hidden=page.kind!=='egg';
  name.value=page.name;name.disabled=!page.nameEditable||!writable;
  age.textContent=page.age;breed.textContent=page.breed;
  description.textContent=page.description;description.scrollTop=0;
  notes.value=page.notes;notes.readOnly=!page.notesEditable||!writable;notes.scrollTop=0;
  prev.disabled=next.disabled=!page.canNavigate;ok.disabled=false;
 }
 // A page that was editable when shown keeps its draft if the connection
 // closes. Submit it to the writer so failure remains visible and cancellable.
 const draft=()=>notes.readOnly?undefined:{name:name.value,notes:notes.value};
 function close(){
  if(!opening||saving)return;
  clearArt();
  session=null;opening=null;
  if(dialog.open)dialog.close();
  returnFocus?.focus();returnFocus=null;
 }
 function commit(direction){
  if(!session||saving||(direction&&!session.page.canNavigate))return;
  const focused=doc.activeElement;
  function resumeFocus(){
   if(!saving)return;
   const active=doc.activeElement;
   if(active&&active!==doc.body&&active!==dialog&&active!==focused)return;
   const enabled=[name,notes,prev,next,ok,cancel].includes(focused)&&!focused.disabled;
   (enabled?focused:direction<0?prev:direction>0?next:ok).focus();
  }
  function complete(){
   cancel.disabled=false;notes.disabled=false;
   if(helpButton)helpButton.disabled=false;
   if(direction){render();resumeFocus();}
   saving=false;
   if(!direction)close();
  }
  function failed(){
   cancel.disabled=notes.disabled=ok.disabled=false;
   if(helpButton)helpButton.disabled=false;
   name.disabled=!session.page.nameEditable;
   prev.disabled=next.disabled=!session.page.canNavigate;
   status.textContent=t('oddballz.eggInfo.saveFailed');
   resumeFocus();saving=false;
  }
  try{
   const result=direction?session.move(direction,draft()):session.accept(draft());
   if(!result){complete();return;}
   saving=true;cancel.disabled=ok.disabled=prev.disabled=next.disabled=name.disabled=notes.disabled=true;
   if(helpButton)helpButton.disabled=true;
   status.textContent=t('oddballz.eggInfo.saving');
   const release=guardPendingEggWrite(win);
   result.then(()=>{release();complete();},()=>{release();failed();});
  }catch{failed();}
 }
 function discard(){if(!saving){session?.cancel();close();}}
 prev.addEventListener('click',()=>commit(-1));next.addEventListener('click',()=>commit(1));
 cancel.addEventListener('click',discard);
 // Dialog 602 has a default OK. The focusable description is a scrollable
 // display, so the browser supplies no implicit submit for Enter here.
 description.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||ok.disabled)return;
  event.preventDefault();form.requestSubmit(ok);
 });
 form.addEventListener('submit',event=>{event.preventDefault();commit(0);});
 dialog.addEventListener('cancel',event=>{event.preventDefault();discard();});
 dialog.addEventListener('close',()=>{if(!dialog.open)discard();});
 doc.addEventListener?.('visibilitychange',()=>{
  if(suspended)return;
  if(doc.hidden&&portraitWork==='loading'){
   clearArt();portraitWork='deferred';
  }else if(!doc.hidden&&portraitWork==='deferred'&&session&&dialog.open){
   showArt(session.page);
  }else syncPortraitTimer();
 });
 win?.addEventListener?.('pagehide',()=>{suspended=true;clearArt();});
 win?.addEventListener?.('pageshow',()=>{
  if(!suspended)return;
  suspended=false;
  if(session&&dialog.open)showArt(session.page);
 });

 async function load(ticket,code,openCode){
  try{
   const data=await loadData();
   if(opening!==ticket)return;
   session=createBook(world,data,code,openCode);render();
   if(doc.activeElement===cancel||doc.activeElement===dialog)(name.disabled?ok:name).focus();
  }catch{
   if(opening===ticket)status.textContent=t('oddballz.eggInfo.failed');
  }finally{
   if(opening===ticket&&helpButton)helpButton.disabled=false;
  }
 }
 function show(openCode,trigger){
  if(opening)return;
  const out=world.crate.out[0],egg=out&&world.crate.eggs.find(egg=>egg.tray===out.tray&&egg.slot===out.slot+1);
  const code=out?egg?.code:null;
  openCode??=egg?.key; // Port addition (egg-copies.js): a copy that is out opens its own page, named by its key.
  const ticket=opening={};
  const stage=doc.getElementById('oddballz-playpen');
  returnFocus=trigger??(doc.activeElement&&doc.activeElement!==doc.body?doc.activeElement:stage);
  title.textContent=t('oddballz.eggInfo.title');status.textContent=t('oddballz.eggInfo.loading');
  fields.hidden=true;ok.disabled=next.disabled=prev.disabled=true;
  if(helpButton)helpButton.disabled=true;
  dialog.show();cancel.focus();
  void load(ticket,code??null,openCode);
 }
 // Menu 102 calls the same first-out slot lookup and dialog directly (11b0:3c0a).
 // The opener is the menu bar's Help heading (app.js bindOddballzMenubar): the command's own button is never shown.
 const menu=doc.getElementById('oddballz-get-info'),bar=doc.getElementById('oddballz-menubar');
 if(menu&&bar){
  menu.addEventListener('click',()=>show(undefined,bar.querySelector('[data-ui-control="menu.help"]')));
  menu.hidden=false;
 }
 return openCode=>{
  if(world.shell.field4===15){
   world.shell.field4=0;
   show(openCode);
  }
  return opening!==null;
 };
}

// 11b8:02b2 / 0371. Get Info opens the just-returned slot, without committing
// the edit. A nonempty OK writes at most 128 characters to profile key 45.
// The prompt holds nothing of the game: the creature is already in its egg and the egg in its tray when it is asked
// (egg.js returnOddballzEgg, which has cleared First Time), and the name is written to the egg's slot when it is given,
// whatever the playpen has done meanwhile (the egg may be out again: the window's title then takes the name). The
// question is asked once for an egg, so a second egg's first return while the prompt is still open waits its turn
// (waiting) and is asked when this one is answered.
export function bindOddballzEggName(doc,world,t,dispatchInfo){
 const dialog=doc.getElementById('egg-name-dialog');
 world.scene.eggNameAvailable=Boolean(dialog);
 if(!dialog)return ()=>false;
 const get=id=>doc.getElementById('egg-name-'+id),input=get('input'),status=get('status'),ok=get('ok'),cancel=get('cancel'),info=get('info');
 // Dialog 616 can name a returned egg without opening the separate book (602).
 info.hidden=get('later').hidden=!world.scene.eggInfoAvailable;
 let egg,saving=false,returnFocus;
 const waiting=[];
 function ask(next){
  egg=next;
  get('prompt').textContent=t('oddballz.eggName.prompt',{breed:egg.name});
  get('later').textContent=t('oddballz.eggName.later',{breed:egg.name});
  const writable=canWriteEggInfo(world.scene);
  status.textContent=writable?'':t('oddballz.eggInfo.saveUnavailable');input.value='';input.disabled=!writable;
  dialog.show();(writable?input:ok).focus();
 }
 function close(){
  dialog.close();egg=null;
  // An egg that was named meanwhile (Egg Info) is not asked.
  const names=world.scene.creatureProfiles?.eggNames;
  let next;
  while((next=waiting.shift())&&names?.get(next.tray+'/'+(next.slot-1)));
  if(next)ask(next);else returnFocus?.focus();
 }
 cancel.addEventListener('click',()=>{if(!saving)close();});
 dialog.addEventListener('cancel',event=>{event.preventDefault();if(!saving)close();});
 info.addEventListener('click',()=>{
  if(saving||!egg||!world.scene.eggInfoAvailable)return;
  const code=egg.key??egg.code;close();world.shell.field4=15;dispatchInfo(code); //key: a copy's own page (egg-copies.js)
 });
 dialog.querySelector('form').addEventListener('submit',async event=>{
  event.preventDefault();if(saving||!egg)return;
  const name=input.value.slice(0,128);
  if(!name){close();return;}
  const retryFocus=doc.activeElement===ok?ok:input;
  saving=true;cancel.disabled=info.disabled=input.disabled=ok.disabled=true;
  const help=get('help');if(help)help.disabled=true;
  const release=guardPendingEggWrite(doc.defaultView);
  try{
   const {tray,slot}=egg;
   await world.scene.writeEggInfo({tray,slot:slot-1,name});
   const profiles=world.scene.creatureProfiles;
   (profiles.eggNames??=new Map()).set(tray+'/'+(slot-1),name);world.refreshPlaypenTitle?.();close();
  }catch{status.textContent=t('oddballz.eggInfo.saveFailed');}
  finally{
   release();
   saving=false;cancel.disabled=info.disabled=input.disabled=ok.disabled=false;if(help)help.disabled=false;
   if(dialog.open&&(!doc.activeElement||doc.activeElement===doc.body||doc.activeElement===dialog))retryFocus.focus();
  }
 });
 function returnedSlot(tray,slot){
   const returned=world.crate.eggs.find(row=>row.tray===tray&&row.slot===slot);
   if(returned&&dialog.open){
    if(returned!==egg&&!waiting.includes(returned))waiting.push(returned);
   }else if(returned){
    returnFocus=doc.activeElement===doc.body?doc.getElementById('oddballz-playpen'):doc.activeElement;
    ask(returned);
   }
 }
 return ()=>{
  const earlier=world.crate.pendingEggNames;
  const posted=world.shell.field4===16;
  if(!posted&&!earlier)return dialog.open;
  const {field20c,field20e}=world.shell;
  if(posted)world.shell.field4=0;
  if(earlier){delete world.crate.pendingEggNames;for(const {tray,slot} of earlier)returnedSlot(tray,slot);}
  const last=earlier?.at(-1);
  if(posted&&(last?.tray!==field20c+1||last.slot!==field20e+1))returnedSlot(field20c+1,field20e+1);
  return dialog.open;
 };
}
