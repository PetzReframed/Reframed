import {readOddballzEggProfile,oddballzEggProfileLabel,OddballzEggVisitDateConflict,ODDBALLZ_EGG_PROFILE_MAX_BYTES} from './egg-profile-import.js';

export function guardPendingEggWrite(win){
 const pending=event=>{event.preventDefault();event.returnValue=true;};
 win?.addEventListener?.('beforeunload',pending);
 return ()=>win?.removeEventListener?.('beforeunload',pending);
}

export function bindOddballzEggProfileImport(doc,world,t){
 const launch=doc.getElementById('odd-file-import'),get=id=>doc.getElementById('egg-import-'+id);
 const dialog=get('dialog');
 if(!launch||!dialog||!world.scene.importEggProfile||!world.crate.eggs.length)return;
 const target=get('target'),file=get('file'),status=get('status'),ok=get('ok'),close=get('close');
 const eggs=new Map();
 for(const egg of world.crate.eggs){
  const key=egg.tray+'/'+egg.slot,option=doc.createElement('option');
  option.value=key;option.textContent=egg.name;target.append(option);eggs.set(key,{egg,option});
 }
 let generation=0,profile=null,saving=false;
 const ready=()=>!world.crate.out.length&&(world.scene.canWriteEggInfo?.()??true);
 function controls(){
  const names=world.scene.creatureProfiles?.eggNames;
  for(const {egg,option} of eggs.values()){
   const name=names?.get(egg.tray+'/'+(egg.slot-1));
   const label=name?t('oddballz.windowTitle.named',{name,breed:egg.name}):egg.name;
   if(option.textContent!==label)option.textContent=label;
  }
  file.disabled=target.disabled=saving||!ready();
  close.disabled=saving;ok.disabled=file.disabled||!profile||!eggs.has(target.value);
 }
 function unavailable(){
  return t(world.crate.out.length?'oddballz.import.putAway':'oddballz.import.unavailable');
 }
 launch.hidden=false;
 launch.addEventListener('click',()=>{
  if(dialog.open)return;
  generation++;profile=null;file.value=target.value='';
  allowed=ready();status.textContent=allowed?'':unavailable();
  controls();dialog.show();(file.disabled?close:file).focus();
 });
 // The playpen runs on under the dialog (app.js manageOddballzDialogs): an egg can be taken out or put back while it
 // is open. What it allows follows the scene whenever the player comes to it, and OK asks again before it writes.
 let allowed=ready();
 function follow(){
  if(!dialog.open||saving||allowed===ready())return;
  allowed=ready();status.textContent=allowed?'':unavailable();controls();
 }
 for(const type of ['pointerover','focusin'])dialog.addEventListener(type,follow);
 close.addEventListener('click',()=>{if(!saving)dialog.close();});
 dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  generation++;profile=null;
  (doc.getElementById('oddballz-menubar')?.querySelector('[data-ui-control="menu.file"]')??launch).focus();
 });
 target.addEventListener('change',controls);
 file.addEventListener('change',async()=>{
  const request=++generation,source=file.files[0];
  profile=null;status.textContent='';controls();
  if(!source)return;
  if(source.size>ODDBALLZ_EGG_PROFILE_MAX_BYTES){status.textContent=t('oddballz.import.tooLarge');return;}
  try{
   const parsed=readOddballzEggProfile(new Uint8Array(await source.arrayBuffer()));
   if(request!==generation||!dialog.open)return;
   profile=parsed;
   const summary=parsed.values.map(([id,value])=>t('oddballz.import.value',{field:oddballzEggProfileLabel(id),value})).join(', ');
   const name=parsed.name===undefined?'':parsed.name?t('oddballz.import.name',{name:parsed.name}):t('oddballz.import.clearName');
   status.textContent=[summary,name].filter(Boolean).join(' ');
  }catch(error){if(request===generation)status.textContent=t('oddballz.import.invalid',{reason:error.message});}
  if(request===generation)controls();
 });
 ok.addEventListener('click',async()=>{
  if(!dialog.open||saving||!profile)return;
  if(!ready()){status.textContent=unavailable();controls();return;}
  const egg=eggs.get(target.value)?.egg;if(!egg)return;
  saving=true;controls();
  const release=guardPendingEggWrite(doc.defaultView);
  try{
   await world.scene.importEggProfile({tray:egg.tray,slot:egg.slot-1,...profile});
   status.textContent=t('oddballz.import.saved',{egg:egg.name});
   profile=null;file.value='';
  }catch(error){status.textContent=t(error instanceof OddballzEggVisitDateConflict?'oddballz.import.dateConflict':'oddballz.eggInfo.saveFailed');}
  finally{release();saving=false;controls();(profile?ok:close).focus();}
 });
 return dialog;
}
