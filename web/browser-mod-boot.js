// Mods (port addition, mods.md): what the game page does about mods at every start. Nothing else of the feature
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
export function createBrowserModBoot({configuration={},storage=null,view=globalThis,notify=()=>{},t=key=>key,namespace='petz-native.application.v1'}={}){
 const enabled=configuration.mods?.enabled===true,session=enabled?Math.random().toString(36).slice(2)+Date.now().toString(36):null;
 const read=key=>{try{const value=JSON.parse(storage?.getItem(key)??'null');return value&&typeof value==='object'?value:null;}catch{return null;}};
 const write=(key,value)=>{try{if(value===null)storage?.removeItem(key);else storage?.setItem(key,JSON.stringify(value));}catch{}};
 let report=null,safe=false,started=false,port=null,live=[],waiting=[],listeners=new Set(),notice=null;
 if(enabled&&typeof view.BroadcastChannel==='function'){
  port=new view.BroadcastChannel(BROWSER_MODS_CHANNEL);
  port.onmessage=({data})=>{
   if(data?.session!==session||data.type!=='report'||!data.report)return;report=data.report;live=Array.isArray(data.references)?data.references.map(String):[];for(const done of waiting.splice(0))done();
   const failed=Array.isArray(report.failed)?report.failed:[];if(report.generation!==null&&!failed.length&&!report.mounted?.length)write(BROWSER_MODS_ACTIVE_KEY,null);
   if(failed.length){notice=t('mods.notice.failed',{count:failed.length,packs:failed.map(f=>f.key||t('mods.notice.allPacks')).slice(0,3).join(', ')});notify(notice,'alert');}
   for(const listener of listeners)try{listener(report);}catch{}
  };
 }
 const active=()=>{const flag=read(BROWSER_MODS_ACTIVE_KEY);return enabled&&Number.isSafeInteger(flag?.generation)&&Number.isSafeInteger(flag?.count)&&flag.count>0?flag:null;};
 // Called once as the game starts. The answer joins the runtime's configuration.
 function begin(){
  started=false;report=null;safe=false;notice=null;const flag=active();if(!flag)return{modsActive:false,modsSession:session};
  const boot=read(BROWSER_MODS_BOOT_KEY);
  if(boot?.state==='starting'&&boot.generation===flag.generation){safe=true;notice=t('mods.notice.safeMode');notify(notice,'alert');return{modsActive:false,modsSession:session};}
  write(BROWSER_MODS_BOOT_KEY,{generation:flag.generation,state:'starting'});started=true;return{modsActive:true,modsSession:session};
 }
 // tick() gives the game's update count while it plays, else null. Two updates later the start has succeeded.
 // The page clears its notices as the game begins to play, so a notice raised during the start is shown again here.
 function confirm(tick){
  if(notice)notify(notice,'alert');
  if(!started)return;const first=tick();let tries=0;
  const watch=()=>{if(!started)return;const now=tick();if(typeof first==='number'&&typeof now==='number'&&now>=first+2){const boot=read(BROWSER_MODS_BOOT_KEY);if(boot?.state==='starting')write(BROWSER_MODS_BOOT_KEY,{generation:boot.generation,state:'ok'});started=false;return;}if(now===null||++tries>2400)return;view.setTimeout(watch,250);};
  view.setTimeout(watch,250);
 }
 return Object.freeze({enabled,get safeMode(){return safe;},get report(){return report;},begin,confirm,
  // The Mods window keeps the key in step with the store after every change and each time it opens.
  setActive(generation,count){if(enabled)write(BROWSER_MODS_ACTIVE_KEY,count>0?{generation,count}:null);},
  // Another try with the same set (the player's choice in the Mods window).
  retry(){write(BROWSER_MODS_BOOT_KEY,null);safe=false;},
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
  // Paths of mounted pack files the game depends on, lower case: any the saved game options name (the Case skin,
  // "Case SkinName", saved when the game closes) and what the running game says it has taken into use since. The
  // options are registry records and option files, live or inside the saved checkpoint (browser-option-platform.js);
  // every value is searched for a mounted name (...\mod_<digest>.bmp or .wav) rather than one option being trusted.
  // A pack that owns one is not disabled, replaced or removed.
  async references(){
   const found=new Set(),NAME=/[a-z]:\\[\x20-\x7e]*?\\mod_[0-9a-f]{64}\.(?:bmp|wav)/gi;
   const take=bytes=>{if(!Array.isArray(bytes)||bytes.length>4096||bytes.some(b=>!Number.isInteger(b)))return;for(const match of String.fromCharCode(...bytes).matchAll(NAME))found.add(match[0].toLowerCase());};
   const scan=value=>{if(Array.isArray(value))take(value);else if(Array.isArray(value?.values))for(const row of value.values)take(row?.bytes);};
   try{for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(namespace+':'))continue;const record=read(key);scan(record);
    for(const entry of Array.isArray(record?.entries)?record.entries:[]){if(typeof entry?.[1]!=='string')continue;try{scan(JSON.parse(entry[1]));}catch{}}}}catch{}
   if(port&&report){await new Promise(resolve=>{waiting.push(resolve);view.setTimeout(resolve,400);try{port.postMessage({session,type:'ask'});}catch{resolve();}});for(const path of live)found.add(path.toLowerCase());}
   return[...found];
  },
  // The game closed: a main-thread game lets go of the versions it held (a worker ends with them).
  release(){started=false;try{port?.postMessage({session,type:'release'});}catch{}},
 });
}
