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
  try{storage.setItem(RECORD,JSON.stringify({state:answer.state,time:now()}));}catch{}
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
