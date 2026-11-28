import {createRehomeTransport} from './browser-rehome-transport.js';
// Where Send report takes a report (port addition, both games): Online Options' Crash and bug reports switch and server
// (browser-online-options.js createBrowserReportSetting). Each report window asks as it opens (the crash window,
// the calm window of an error the game recovered from, Help > Report a Bug...): lookup(take, say) gives take the
// window's target, {configuration, fetch}. configuration is what that server takes, as a runtime configuration's
// crashReports says it (enabled, the size limits and the attachment switches), or null where Send report is not
// offered; fetch sends the report there. Only while a server is asked, say(text) tells the window: the sentence of the
// asking first, then, after take, the sentence of a server that takes no report from it, or '' once it answered.
// - Switched off: no configuration (off: true), as for a server that takes no reports, and no server is asked.
// - The page's own server, the default on the web (the setting's default server is the page's origin): the page's
//   runtime configuration and its own /api/crash-reports, as before the setting existed, given at once. A page that
//   reads its runtime configuration after it is made (Oddballz's) gives a promise of it instead: the target is then
//   given once it is read, with no configuration (no Send) where it cannot be read.
// - Another server, on desktop always (the desktop app's own server takes no reports): its settings are asked of it
//   (GET /api/crash-reports) and the report is sent to it through the transport Rehome's requests take
//   (browser-rehome-transport.js): on desktop the desktop app's local forwarder (desktop/src/reports.rs), on the web
//   the network worker, which another server answers only for a page origin it lists (PETZ_CRASH_REPORTS_ALLOWED_ORIGINS).
//   A server that cannot be reached, refuses this page, answers anything but its settings or takes no reports gives no
//   configuration, so Send report is not offered.
// A changed setting is taken by the next window; nothing about the report itself is sent before the player presses Send.
const SIZES=['maxBytes','maxRequestBytes','maxScreenshotBytes','maxSavedDataBytes'];
// The settings another server answers, kept only when they are complete and plain: the switches as booleans, each
// size a positive whole number of bytes.
export function browserReportSettings(value){
 if(value?.enabled!==true||!SIZES.every(key=>Number.isSafeInteger(value[key])&&value[key]>0))return null;
 return Object.freeze({enabled:true,...Object.fromEntries(SIZES.map(key=>[key,value[key]])),screenshotEnabled:value.screenshotEnabled===true,savedDataEnabled:value.savedDataEnabled===true});
}
// A window made with its server's configuration and fetch, as before the setting existed (a test, a page that gives
// them itself): its target is given at once.
export function browserReportServerOf(configuration,fetch){
 const target=Object.freeze({configuration,fetch});return Object.freeze({lookup:take=>take(target)});
}
export function createBrowserReportServer({setting,configuration=null,desktop=false,fetch,t,transport=createRehomeTransport({fetch,desktop,select:'/__desktop/reports/origin',header:'X-Reframed-Report-Origin'})}){
 const later=typeof configuration?.then==='function',own=later?null:Object.freeze({configuration,fetch}),off=Object.freeze({configuration:null,fetch,off:true});
 return Object.freeze({lookup(take,say=()=>{}){
  if(!setting.enabled)return take(off);
  if(!desktop&&!setting.usesCustomServer){
   if(!later)return take(own);
   void configuration.then(value=>value??null,()=>null).then(value=>take(Object.freeze({configuration:value,fetch})));return;
  }
  const server=setting.serverUrl,send=(path,options)=>transport(server,path,options);
  say(t('error.reportServerAsking',{server}));
  void send('/api/crash-reports',{cache:'no-store'}).then(async response=>response.ok?browserReportSettings(await response.json()):null).catch(()=>null).then(value=>{
   take(Object.freeze({configuration:value,fetch:send}));say(value?'':t('error.reportServerUnavailable',{server}));
  });
 }});
}
