import {createBrowserOptionsPanels} from './browser-options-panels.js';
import {createBrowserI18n} from './browser-i18n.js';

export const REHOME_KEY='petz-port.rehome-enabled',REHOME_SERVER_KEY='petz-port.rehome-server';
// Sending crash and bug reports (port addition): Send report (browser-report-server.js) has a switch and a server of its
// own, kept and checked as Rehome's are. Each game keeps them in its own storage: Petz 5 under these keys, Oddballz under
// the same names in its own preferences, so with its "oddballz." prefix (oddballz/storage.js).
export const REPORTS_KEY='petz-port.reports-enabled',REPORTS_SERVER_KEY='petz-port.reports-server';
export const PUBLIC_REHOME_ORIGIN='https://reframed.petzonline.party';
const UPDATE_SERVER='https://github.com/PetzReframed/Reframed/releases/latest/download';

// An online service's switch and server, on by default: Rehome's and the reports'. A refused server is said in the page
// catalog (online.serverInvalid, online.serverIncompatible); without the page's i18n, in English.
function createBrowserServerSetting(enabledKey,serverKey,{storage=null,defaultServer=PUBLIC_REHOME_ORIGIN,desktop=false,fallback=true,i18n=createBrowserI18n()}={}){
 const flags=new Set(),servers=new Set();
 let enabled=fallback,serverUrl=defaultServer;
 function origin(text){
  const raw=String(text).trim();
  if(/[@\s]/.test(raw)||!/^https?:\/\/[^/?#\\]+\/?$/i.test(raw))throw Error(i18n.t('online.serverInvalid'));
  const url=new URL(raw);
  if(url.username||url.password||(!desktop&&defaultServer.startsWith('https:')&&url.protocol==='http:'))throw Error(i18n.t('online.serverIncompatible'));
  return url.origin;
 }
 try{const stored=storage?.getItem(enabledKey);if(stored==='true'||stored==='false')enabled=stored==='true';}catch{}
 try{const stored=storage?.getItem(serverKey);if(stored)serverUrl=origin(stored);}catch{}
 return{get enabled(){return enabled;},get serverUrl(){return serverUrl;},get usesCustomServer(){return serverUrl!==defaultServer;},defaultServer,normalize:origin,
  set(value){value=value===true;if(value===enabled)return;enabled=value;try{storage?.setItem(enabledKey,String(value));}catch{}for(const fn of flags)fn(value);},
  setServerUrl(text){const next=origin(text);if(next===serverUrl)return;serverUrl=next;try{if(next===defaultServer)storage?.removeItem(serverKey);else storage?.setItem(serverKey,next);}catch{}for(const fn of servers)fn(next);},
  subscribe(fn){flags.add(fn);return()=>flags.delete(fn);},subscribeServer(fn){servers.add(fn);return()=>servers.delete(fn);}
 };
}
export function createBrowserRehomeSetting(options){return createBrowserServerSetting(REHOME_KEY,REHOME_SERVER_KEY,options);}
export function createBrowserReportSetting(options){return createBrowserServerSetting(REPORTS_KEY,REPORTS_SERVER_KEY,options);}

// rehome: Petz 5's Rehome setting (Oddballz has no rehoming and no such section). reports: the game's report setting
// (createBrowserReportSetting), both games'. desktopFetch: the installed game's own server, for its update settings.
export function createBrowserOnlineOptions({container,i18n,rehome=null,reports=null,desktopFetch=null}){
 const {t}=i18n;
 async function updateSettings(value){
  const response=await desktopFetch('/__desktop/update-settings',{method:value?'PUT':'GET',cache:'no-store',
   headers:{'X-Reframed-Update-Settings':'1',...(value?{'Content-Type':'application/json'}:{})},...(value?{body:JSON.stringify(value)}:{})});
  if(!response.ok)throw Error(t('online.updateError',{status:response.status}));
  return response.json();
 }
 return createBrowserOptionsPanels({container,i18n,panels:{online:{title:()=>t('online.title'),async build(p,{input,node,button,run,footer,close,isActive}){
  function section(label){const group=node('fieldset');group.appendChild(node('legend',label));p.body.appendChild(group);return group;}
  function server(group,label,initial,defaultValue){
   const field=input(p,label,'url',group);field.value=initial;field.className='nd-edit nd-sunken';field.style.width='min(65vw,330px)';
   group.appendChild(button(p,t('online.reset'),()=>{field.value=defaultValue;}));return field;
  }
  let share,site,sending,reportSite,automatic,updates,initialUpdates;
  if(rehome){const group=section(t('online.rehome'));share=input(p,t('online.rehomeEnabled'),'checkbox',group);share.checked=rehome.enabled;
   site=server(group,t('online.rehomeServer'),rehome.serverUrl,rehome.defaultServer);}
  if(reports){const group=section(t('online.reports'));sending=input(p,t('online.reportsEnabled'),'checkbox',group);sending.checked=reports.enabled;
   reportSite=server(group,t('online.reportServer'),reports.serverUrl,reports.defaultServer);}
  if(desktopFetch){
   const group=section(t('online.updates'));automatic=input(p,t('online.automatic'),'checkbox',group);
   updates=server(group,t('online.updateServer'),'',UPDATE_SERVER);
   await run(p,async()=>{initialUpdates=await updateSettings();if(isActive()){automatic.checked=initialUpdates.autoUpdate;updates.value=initialUpdates.server;}});
   if(!isActive())return;
   if(!initialUpdates){for(const entry of p.controls)if(group.contains(entry.element)){entry.allowed=()=>false;entry.element.disabled=true;}}
  }
  // Both servers are checked before anything is kept: a refused one leaves every setting as it was.
  p.keep=()=>run(p,async()=>{
   const selected=rehome?.normalize(site.value),reportServer=reports?.normalize(reportSite.value);
   if(initialUpdates&&(automatic.checked!==initialUpdates.autoUpdate||updates.value!==initialUpdates.server))
    await updateSettings({autoUpdate:automatic.checked,server:updates.value.trim()});
   if(rehome){rehome.setServerUrl(selected);rehome.set(share.checked);}
   if(reports){reports.setServerUrl(reportServer);reports.set(sending.checked);}
   close();
  });
  // Disable online (port addition): a check box at the left of Cancel and OK over every online switch of this window
  // (Rehome, sending reports and, on the desktop game, automatic updates once read). It is ticked while every switch is
  // off. Ticking it turns them all off; clearing it puts back the switches as they were before it was ticked (all on when
  // none was). OK keeps it and Cancel puts it back, as for any change here; the servers stay as they are.
  const switches=[share,sending,initialUpdates?automatic:null].filter(Boolean);
  let offline=null;
  if(switches.length){
   offline=node('span');offline.style.display='flex';
   const box=input(p,t('online.disableAll'),'checkbox',offline);box.parentElement.style.margin='0';box.dataset.onlineDisable='true';
   let before=null;const sync=()=>{box.checked=switches.every(s=>!s.checked);};sync();
   box.addEventListener('change',()=>{
    if(box.checked){before=switches.map(s=>s.checked);for(const s of switches)s.checked=false;}
    else{const back=before?.some(Boolean)?before:switches.map(()=>true);switches.forEach((s,i)=>{s.checked=back[i];});before=null;}
    sync();
   });
   for(const s of switches)s.addEventListener('change',()=>{before=null;sync();});
  }
  p.dismiss=()=>{if(!p.busy)close();};footer(p,{cancel:true,cancelLabel:t('behavior.cancel'),keepLabel:t('behavior.ok'),start:offline});
 }}}});
}
