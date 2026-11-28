import {createBrowserOptionsPanels} from './browser-options-panels.js';
import {createBrowserI18n} from './browser-i18n.js';

export const REHOME_KEY='petz-port.rehome-enabled',REHOME_SERVER_KEY='petz-port.rehome-server';
export const PUBLIC_REHOME_ORIGIN='https://reframed.petzonline.party';
const UPDATE_SERVER='https://github.com/PetzReframed/Reframed/releases/latest/download';

// A refused server is said in the page catalog (online.serverInvalid, online.serverIncompatible); without the page's
// i18n, in English.
export function createBrowserRehomeSetting({storage=null,defaultServer=PUBLIC_REHOME_ORIGIN,desktop=false,fallback=true,i18n=createBrowserI18n()}={}){
 const flags=new Set(),servers=new Set();
 let enabled=fallback,serverUrl=defaultServer;
 function origin(text){
  const raw=String(text).trim();
  if(/[@\s]/.test(raw)||!/^https?:\/\/[^/?#\\]+\/?$/i.test(raw))throw Error(i18n.t('online.serverInvalid'));
  const url=new URL(raw);
  if(url.username||url.password||(!desktop&&defaultServer.startsWith('https:')&&url.protocol==='http:'))throw Error(i18n.t('online.serverIncompatible'));
  return url.origin;
 }
 try{const stored=storage?.getItem(REHOME_KEY);if(stored==='true'||stored==='false')enabled=stored==='true';}catch{}
 try{const stored=storage?.getItem(REHOME_SERVER_KEY);if(stored)serverUrl=origin(stored);}catch{}
 return{get enabled(){return enabled;},get serverUrl(){return serverUrl;},get usesCustomServer(){return serverUrl!==defaultServer;},defaultServer,normalize:origin,
  set(value){value=value===true;if(value===enabled)return;enabled=value;try{storage?.setItem(REHOME_KEY,String(value));}catch{}for(const fn of flags)fn(value);},
  setServerUrl(text){const next=origin(text);if(next===serverUrl)return;serverUrl=next;try{if(next===defaultServer)storage?.removeItem(REHOME_SERVER_KEY);else storage?.setItem(REHOME_SERVER_KEY,next);}catch{}for(const fn of servers)fn(next);},
  subscribe(fn){flags.add(fn);return()=>flags.delete(fn);},subscribeServer(fn){servers.add(fn);return()=>servers.delete(fn);}
 };
}

export function createBrowserOnlineOptions({container,i18n,rehome=null,desktopFetch=null}){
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
  let share,site,automatic,updates,initialUpdates;
  if(rehome){const group=section(t('online.rehome'));share=input(p,t('online.rehomeEnabled'),'checkbox',group);share.checked=rehome.enabled;
   site=server(group,t('online.rehomeServer'),rehome.serverUrl,rehome.defaultServer);}
  if(desktopFetch){
   const group=section(t('online.updates'));automatic=input(p,t('online.automatic'),'checkbox',group);
   updates=server(group,t('online.updateServer'),'',UPDATE_SERVER);
   await run(p,async()=>{initialUpdates=await updateSettings();if(isActive()){automatic.checked=initialUpdates.autoUpdate;updates.value=initialUpdates.server;}});
   if(!isActive())return;
   if(!initialUpdates){for(const entry of p.controls)if(group.contains(entry.element)){entry.allowed=()=>false;entry.element.disabled=true;}}
  }
  p.keep=()=>run(p,async()=>{
   const selected=rehome?.normalize(site.value);
   if(initialUpdates&&(automatic.checked!==initialUpdates.autoUpdate||updates.value!==initialUpdates.server))
    await updateSettings({autoUpdate:automatic.checked,server:updates.value.trim()});
   if(rehome){rehome.setServerUrl(selected);rehome.set(share.checked);}
   close();
  });
  p.dismiss=()=>{if(!p.busy)close();};footer(p,{cancel:true,cancelLabel:t('behavior.cancel'),keepLabel:t('behavior.ok')});
 }}}});
}
