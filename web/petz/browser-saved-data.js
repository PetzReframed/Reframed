// Keeping the player's saved data (port addition; setup/browser-dependencies.md "Saved data on phones").
// Two things, both after the game has begun and neither in the way of its start:
// - The browser is asked to keep the site's data (navigator.storage.persist()), in every browser that has the call.
//   Chromium and Safari decide by themselves and show nothing; Firefox asks the player. So the request is made in the
//   first touch or key the game receives after it began: a question, where a browser asks one, then answers something
//   the player did, and nothing appears while the game loads. The answer is kept in one settings key (yes, no or
//   unsupported) for the diagnostics page and the error report.
// - On an iPhone or iPad, in a browser tab, saved Petz are at risk: Safari deletes a site's data after seven days of
//   browser use without a visit, unless the site runs from the Home Screen, and a private window or a browser that
//   keeps nothing loses them when it closes. Such a player is told once, in a small classic panel that the player
//   dismisses; the dismissal is remembered in a settings key (where settings do not survive, it is told again).
//   Nothing is shown on any other device, as a Home Screen app, where the browser agreed to keep the data, or where
//   the deployment hides notice.saved_data.
// File > Local Files' storage summary (createBrowserStorageSummary below, placed by browser-local-files-panel.js) reads
// what the browser says of the site's storage (readBrowserStorageState), asks again with the same request and keeps
// that answer in the same key.
import {classicPortPanel,classicPushButton} from '../shared/browser-classic-dialog-style.js';
export const BROWSER_SAVED_DATA_CONTROL='notice.saved_data';
const RECORD='petz-port.storage-persist',DISMISSED='petz-port.saved-data-note';

// Asks the browser to keep the site's data. Resolves (never rejects) with state 'yes', 'no' or 'unsupported' and the
// quota the browser reports, if any. A browser that already keeps the data is not asked again.
export async function requestBrowserStoragePersistence(view){
 let state='unsupported',quota;
 try{
  const manager=view.navigator?.storage;
  if(typeof manager?.persist==='function'){
   state='no';let kept=typeof manager.persisted==='function'?await manager.persisted():false;
   if(kept!==true)kept=await manager.persist();
   if(kept===true)state='yes';
  }
  if(typeof manager?.estimate==='function'){const estimate=await manager.estimate();if(typeof estimate?.quota==='number')quota=estimate.quota;}
 }catch{}
 return{state,quota};
}
// Which note this player needs: 'week' (a tab on an iPhone or iPad whose data the browser may delete), 'session' (there,
// in a browser that keeps nothing) or null. platform and storageKind are browser-capabilities.js's.
export function browserSavedDataRisk({platform,state,kind}){
 if(!platform?.ios||platform.standalone)return null;
 if(kind==='temporary')return 'session';
 return state==='yes'?null:'week';
}
// The stored answer of the last request: {state,time} or null.
export function browserStoragePersistenceRecord(storage){
 try{const value=JSON.parse(storage.getItem(RECORD)??'null');return ['yes','no','unsupported'].includes(value?.state)?{state:value.state,time:typeof value.time==='number'?value.time:0}:null;}catch{return null;}
}
// Keeps the answer of a request (state 'yes', 'no' or 'unsupported', time in milliseconds) where the diagnostics page
// and the error report read it. Settings that cannot be written keep nothing.
export function keepBrowserStoragePersistence(storage,state,time){try{storage.setItem(RECORD,JSON.stringify({state,time}));}catch{}}
// What the browser says of the site's storage, asking it nothing: estimate, its estimate of the whole site's usage and
// quota in bytes (estimate(); null where it gives none or a figure that is not one), kept, whether it keeps the site's
// data (persisted(); false where it does not say), askable, whether it can be asked to (persist()). A call that is
// missing or throws counts as unanswered. Resolves, never rejects.
export async function readBrowserStorageState(view){
 let manager=null,askable=false;try{manager=view.navigator?.storage??null;askable=typeof manager?.persist==='function';}catch{}
 const call=async name=>{try{return typeof manager?.[name]==='function'?await manager[name]():undefined;}catch{return undefined;}};
 const [kept,estimate]=await Promise.all([call('persisted'),call('estimate')]),usage=estimate?.usage,quota=estimate?.quota;
 return{estimate:Number.isFinite(usage)&&Number.isFinite(quota)&&usage>=0&&quota>0?{usage,quota}:null,kept:kept===true,askable};
}
// The storage summary (port addition), which File > Local Files places below its usage line
// (browser-local-files-panel.js, which also gives the window's size format, size): what this browser keeps of the site,
// in parts that never mix their figures.
// - What the game measured: the bytes of the player's files the window lists, by folder (files(rows) from the
//   window's session: the store's records, whose size a write checked with the bytes' SHA-256, and the running game's
//   pets and playscenes). Before Run and after Close the window lists neither the game's pets nor its playscenes, and
//   the summary counts what the window lists.
// - The browser's estimate for the whole site, the game's own downloaded files included: estimate()'s usage and
//   quota, said as the browser's; nothing where it gives none.
// - Whether the browser keeps the site's data (persisted()): it does; it refused when last asked (the stored answer,
//   browserStoragePersistenceRecord); it has not agreed; or it cannot be asked (no persist()). Where it can be asked
//   and does not keep the data, Ask the browser asks again with the page's own request, whose answer is kept where the
//   page keeps it. The window stays usable and the game goes on while the browser answers.
// - One sentence that says to keep a copy with File > Backup... where the store could not be opened (unavailable()),
//   where the storage looks private (browser-capabilities.js storageKind 'temporary': not kept, room for under
//   1 GiB), where the browser refused one of the window's writes for want of room (quota(): the refusal
//   browser-quota, whose own line the window shows; said until the window closes) or where the estimate's usage is at
//   least STORAGE_NEARLY_FULL of its quota (a judgment, not a figure of any browser's). The first that holds is said.
// Nothing is sent anywhere: the browser is only asked what it says of itself. The place keeps one height whatever it
// says (three lines, scrolling inside), and the button keeps its place while it is hidden.
const STORAGE_NEARLY_FULL=0.9;
export function createBrowserStorageSummary(doc,{view,storage,capabilities,i18n,size}){
 const {t}=i18n,place=doc.createElement('div'),text=doc.createElement('p'),ask=classicPushButton(doc,t('localFiles.storage.ask'));
 const shown={files:null,unavailable:false,quota:false,browser:null,asking:false};
 place.dataset.localFilesStorage='true';Object.assign(place.style,{display:'flex',flexWrap:'wrap',alignItems:'flex-start',gap:'6px',margin:'6px 0 0',color:'#404040'});
 Object.assign(text.style,{flex:'1 1 240px',minWidth:'0',margin:'0',boxSizing:'content-box',height:'3lh',overflowY:'auto',overflowWrap:'anywhere'}); //a narrow window puts the button below
 text.id='local-files-storage-text';ask.dataset.localFilesStorageAsk='true';ask.setAttribute('aria-describedby',text.id);ask.style.flex='none';
 function draw(){
  const {files,browser}=shown,parts=[];
  if(files)parts.push(files.length?t('localFiles.storage.measured',{sizes:i18n.list(files.map(f=>t('localFiles.storage.folder',{folder:t('localFiles.folder.'+f.folder),size:size(f.bytes)})))}):t('localFiles.storage.measuredNone'));
  if(browser?.estimate)parts.push(t('localFiles.storage.estimate',{usage:size(browser.estimate.usage),quota:size(browser.estimate.quota)}));
  const kept=!browser?'':browser.kept?'kept':!browser.askable?'unsupported':browserStoragePersistenceRecord(storage)?.state==='no'?'refused':'notKept';
  if(kept)parts.push(t('localFiles.storage.'+kept));
  const risk=shown.unavailable?'unavailable':browser&&capabilities?.storageKind?.(browser.kept,browser.estimate?.quota)==='temporary'?'private':shown.quota?'quota':browser?.estimate&&browser.estimate.usage>=browser.estimate.quota*STORAGE_NEARLY_FULL?'full':'';
  if(risk)parts.push(t('localFiles.storage.risk.'+risk));
  text.textContent=parts.join(' ');place.dataset.kept=kept;place.dataset.risk=risk;
  const offered=kept==='refused'||kept==='notKept';ask.style.visibility=offered?'visible':'hidden';ask.disabled=!offered||shown.asking;
 }
 // The browser is asked again whenever the window reads its files again, so that its estimate follows an added or
 // deleted file; only the latest answer is shown.
 let readings=0;const read=async()=>{const mine=++readings,state=await readBrowserStorageState(view);if(mine===readings){shown.browser=state;draw();}};
 // The button is disabled while the browser answers, which takes the keyboard from it: it is given back, to the button
 // or, once that is hidden, to the window.
 ask.addEventListener('click',()=>{if(ask.disabled)return;const focused=doc.activeElement===ask;shown.asking=true;draw();void requestBrowserStoragePersistence(view).then(answer=>{keepBrowserStoragePersistence(storage,answer.state,Date.now());return read();}).finally(()=>{shown.asking=false;draw();if(focused&&place.isConnected)(ask.disabled?place.closest('[role=dialog]'):ask)?.focus();});});
 place.append(text,ask);draw();void read();
 return{element:place,files(rows){shown.files=rows;draw();void read();},unavailable(){shown.unavailable=true;draw();},quota(){shown.quota=true;draw();}};
}
// The panel: the stage's lower edge, inside it and never wider or taller than it (upright phone: below the fitted game;
// sideways: over the game's lower part). area: the game view. Returns the function that removes it.
function presentNote({document:doc,area,title,text,ok,closeLabel,kind,dismiss}){
 const view=doc.defaultView,holder=doc.createElement('div'),{dialog,body}=classicPortPanel(doc,title,dismiss,closeLabel,{resizable:false}),message=doc.createElement('p'),actions=doc.createElement('div'),button=classicPushButton(doc,ok);
 holder.dataset.savedDataNote=kind;Object.assign(holder.style,{position:'fixed',zIndex:'40',boxSizing:'border-box',display:'flex'});
 dialog.setAttribute('role','region');dialog.setAttribute('aria-label',title);
 Object.assign(message.style,{margin:'0 0 10px',font:'16px/22px Tahoma, sans-serif',letterSpacing:'normal',overflowWrap:'anywhere',whiteSpace:'normal'});message.textContent=text;
 Object.assign(actions.style,{display:'flex',justifyContent:'flex-end'});Object.assign(button.style,{minHeight:'44px',height:'auto',minWidth:'96px',font:'16px/22px Tahoma, sans-serif',letterSpacing:'normal'});
 button.addEventListener('click',dismiss);actions.append(button);body.append(message,actions);holder.append(dialog);
 // Presses on the note are the note's: they do not reach the game under it.
 for(const type of ['pointerdown','pointerup','pointermove','click','dblclick','contextmenu','wheel','keydown','keyup'])holder.addEventListener(type,event=>event.stopPropagation());
 function place(){
  const r=area.getBoundingClientRect?.(),width=view.innerWidth,height=view.innerHeight;if(!r)return;
  const left=Math.max(0,r.left),right=Math.min(width,r.right),top=Math.max(0,r.top),bottom=Math.min(height,r.bottom),room=Math.max(120,right-left-16),tall=Math.max(120,bottom-top-16),wide=Math.min(480,room);
  Object.assign(dialog.style,{width:wide+'px',maxWidth:'none',maxHeight:tall+'px'});
  Object.assign(holder.style,{left:left+(right-left-wide)/2+'px',bottom:Math.max(8,height-bottom+8)+'px',width:wide+'px'});
 }
 view.addEventListener?.('resize',place);view.visualViewport?.addEventListener?.('resize',place);
 const observer=typeof view.ResizeObserver==='function'?new view.ResizeObserver(place):null;observer?.observe(area);
 doc.body.append(holder);place();
 return()=>{view.removeEventListener?.('resize',place);view.visualViewport?.removeEventListener?.('resize',place);observer?.disconnect();holder.remove();};
}
// view: the page's window. storage: the settings storage (localStorage) or null. capabilities: browser-capabilities.js's
// object. hidden: the deployment hides the note (the request is still made). present: builds the panel (tests replace it).
// begin() arms the one request, at the next touch or key; hide() removes a shown note without dismissing it.
export function createBrowserSavedData({view,storage=null,capabilities=view.petzBrowserCapabilities??null,t,area=null,hidden=false,now=()=>Date.now(),present=presentNote}){
 let begun=false,remove=null,result=null;
 const dismissed=()=>{try{return storage.getItem(DISMISSED)!==null;}catch{return false;}};
 function hide(){remove?.();remove=null;}
 function dismiss(){try{storage.setItem(DISMISSED,String(now()));}catch{}hide();}
 function show(kind){
  if(remove||hidden||dismissed())return;
  try{remove=present({document:view.document,area,kind,title:t('savedData.title'),text:t(kind==='session'?'savedData.session':'savedData.week'),ok:t('savedData.ok'),closeLabel:t('dialog.closeWindow'),dismiss});}catch(error){remove=null;view.console?.error?.(error);}
 }
 async function ask(){
  const answer=await requestBrowserStoragePersistence(view);
  keepBrowserStoragePersistence(storage,answer.state,now());
  const platform=capabilities?.platform(view)??null,kind=capabilities?.storageKind(answer.state==='yes',answer.quota)??'unknown',risk=browserSavedDataRisk({platform,state:answer.state,kind});
  result={...answer,kind,risk};if(risk)show(risk);return result;
 }
 function begin(){
  if(begun||typeof view.addEventListener!=='function')return;begun=true;
  const events=['pointerup','keyup'],once=()=>{for(const type of events)view.removeEventListener(type,once,true);void ask().catch(error=>view.console?.error?.(error));};
  for(const type of events)view.addEventListener(type,once,true);
 }
 return Object.freeze({begin,hide,ask,get shown(){return remove!==null;},get result(){return result;},recorded:()=>browserStoragePersistenceRecord(storage)});
}
