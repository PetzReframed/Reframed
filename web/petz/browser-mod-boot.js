// Mods (port addition, petz/interface/mods.md): what the game page does about mods at every start. Nothing else of the feature
// is loaded until Options > Mods... is opened or a start has packs to mount.
// - One settings key says whether any pack is enabled. Without it a start costs two settings reads: no store is
//   opened and no mods module is fetched. The keys are not player settings: Back Up, Restore and the resets
//   leave them alone (their names are outside the petz-port. prefix those carry). A key left set while the store
//   has no enabled pack is removed by the first start that finds nothing to mount.
// - A start with packs first notes "starting"; the note becomes "ok" once the game has run its first updates.
//   A start that finds "starting" for the same selection knows the last one never got that far: it starts
//   without mods and says so, and Options > Mods... offers the return to the previous set or another try.
// - The starting game (page or worker) reports what it mounted on a BroadcastChannel; the page keeps the
//   latest report for the Mods window and shows a notice when a pack was left out.
export const BROWSER_MODS_ACTIVE_KEY='petz-mods.active',BROWSER_MODS_BOOT_KEY='petz-mods.boot',BROWSER_MODS_CHANNEL='petz-mods.runtime';
export const UNKNOWN_LIVE_MOD_BREEDS='unknown-live-breed-provider';
export const UNKNOWN_LIVE_MOD_ROOMS='c:\\petz\\resource\\area\\*.env';
export function createBrowserModBoot({configuration={},storage=null,view=globalThis,notify=()=>{},t=key=>key,namespace='petz-native.application.v1'}={}){
 const enabled=configuration.mods?.enabled===true;
 const read=key=>{try{const value=JSON.parse(storage?.getItem(key)??'null');return value&&typeof value==='object'?value:null;}catch{return null;}};
 const write=(key,value)=>{try{if(value===null)storage?.removeItem(key);else storage?.setItem(key,JSON.stringify(value));}catch{}};
 let report=null,safe=false,started=false,port=null,live=[],running=false,session=null,startGeneration=null,sequence=0,listeners=new Set(),notice=null;
 const waiting=new Map();
 let previousBoot=null;
 if(enabled&&typeof view.BroadcastChannel==='function'){
  port=new view.BroadcastChannel(BROWSER_MODS_CHANNEL);
  port.onmessage=({data})=>{
   if(!running||data?.session!==session)return;
   if(data.type==='references'){
    const finish=waiting.get(data.request);
    if(finish)finish(Array.isArray(data.references)&&data.references.every(p=>typeof p==='string')?data.references:null);
    return;
   }
   if(data.type!=='report'||!data.report)return;report=data.report;
   const failed=Array.isArray(report.failed)?report.failed:[];if(report.generation!==null&&!failed.length&&!report.mounted?.length&&active()?.generation===startGeneration)write(BROWSER_MODS_ACTIVE_KEY,null);
   if(failed.length){notice=t('mods.notice.failed',{count:failed.length,packs:failed.map(f=>f.key||t('mods.notice.allPacks')).slice(0,3).join(', ')});notify(notice,'alert');}
   for(const listener of listeners)try{listener(report);}catch{}
  };
 }
 const active=()=>{const flag=read(BROWSER_MODS_ACTIVE_KEY);return enabled&&Number.isSafeInteger(flag?.generation)&&Number.isSafeInteger(flag?.count)&&flag.count>0?flag:null;};
 // Called once as the game starts. The answer joins the runtime's configuration.
 function begin(){
  started=false;running=false;report=null;live=[];safe=false;notice=null;
  for(const finish of waiting.values())finish(null);
  session=enabled?Math.random().toString(36).slice(2)+Date.now().toString(36):null;
  const flag=active();startGeneration=flag?.generation??null;if(!flag)return{modsActive:false,modsSession:session};
  const boot=read(BROWSER_MODS_BOOT_KEY);
  if(boot?.state==='starting'&&boot.generation===flag.generation){safe=true;notice=t('mods.notice.safeMode');notify(notice,'alert');return{modsActive:false,modsSession:session};}
  previousBoot=boot;write(BROWSER_MODS_BOOT_KEY,{generation:flag.generation,state:'starting',session});started=true;running=true;return{modsActive:true,modsSession:session};
 }
 // tick() gives the game's update count while it plays, else null. Two updates later the start has succeeded.
 // The page clears its notices as the game begins to play, so a notice raised during the start is shown again here.
 function confirm(tick,phase=()=> 'playing'){
  if(notice)notify(notice,'alert');
  if(!started)return;
  const confirmingSession=session;let first=tick(),tries=0;
  const watch=()=>{
   if(!started||session!==confirmingSession)return;
   const state=phase();
   if(state==='closing'){view.setTimeout(watch,250);return;}
   if(state!=='playing')return;
   const now=tick();
   if(first==null&&typeof now==='number')first=now;
   if(typeof first==='number'&&typeof now==='number'&&now>=first+2){
    const boot=read(BROWSER_MODS_BOOT_KEY);
    if(boot?.state==='starting'&&boot.session===confirmingSession)write(BROWSER_MODS_BOOT_KEY,{generation:boot.generation,state:'ok'});
    started=false;return;
   }
   if((first!=null&&now===null)||++tries>2400)return;
   view.setTimeout(watch,250);
  };
  view.setTimeout(watch,250);
 }
 return Object.freeze({enabled,get hasEnabledPacks(){return Boolean(active());},get safeMode(){return safe;},get report(){return report;},begin,confirm,
  canMountNextStart(){const flag=active(),boot=read(BROWSER_MODS_BOOT_KEY);return Boolean(flag)&&!(boot?.state==='starting'&&boot.generation===flag.generation);},
  // The Mods window keeps the key in step with the store after every change and each time it opens.
  setActive(generation,count){if(enabled)write(BROWSER_MODS_ACTIVE_KEY,count>0?{generation,count}:null);},
  // Another try with the same set (the player's choice in the Mods window).
  retry(){write(BROWSER_MODS_BOOT_KEY,null);safe=false;},
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
  // Paths of mounted pack files the game depends on, lower case: any the saved game options name (the Case skin,
  // "Case SkinName", saved when the game closes) and what the running game says it has taken into use since. The
  // options are registry records and option files, live or inside the saved checkpoint (browser-option-platform.js);
  // the effective startup room and saved Host toy rows also retain their playscene path.
  // A pack that owns one is not disabled, replaced or removed.
  async references(){
   const {savedModReferences}=await import('./browser-mod-saved-references.js');
   const found=savedModReferences(storage,namespace);
   if(running){
    const askedSession=session,request=++sequence;
    const paths=port?await new Promise(resolve=>{
     const finish=value=>{waiting.delete(request);resolve(value);};waiting.set(request,finish);
     view.setTimeout(()=>{if(waiting.has(request))finish(null);},400);
     try{port.postMessage({session,type:'ask',request});}catch{finish(null);}
    }):null;
    if(running){
     if(session===askedSession&&paths!==null)live=paths;
     else{
      // A room can become current or gain a toy since the last report. Keep every potentially mounted room.
      if(Array.isArray(report?.playscenes)){for(const room of report.playscenes)found.add(room.path.toLowerCase());}
      else found.add(UNKNOWN_LIVE_MOD_ROOMS);
      if(Array.isArray(report?.breeds)){for(const breed of report.breeds)found.add(breed.path.toLowerCase());}
      else found.add(UNKNOWN_LIVE_MOD_BREEDS);
     }
     for(const path of (session===askedSession&&paths!==null?paths:live))found.add(path.toLowerCase());
    }
   }
   return[...found];
  },
  // The game closed: a main-thread game lets go of the versions it held (a worker ends with them).
  release({cancelStart=false}={}){
   // Cancelling resource preparation permits the previous room to start with the same mod selection.
   if(cancelStart&&started){const boot=read(BROWSER_MODS_BOOT_KEY);if(boot?.state==='starting'&&boot.session===session)write(BROWSER_MODS_BOOT_KEY,previousBoot);}
   started=false;running=false;live=[];for(const finish of waiting.values())finish(null);try{port?.postMessage({session,type:'release'});}catch{}
  },
 });
}
