// Oddballz's reports (port additions, as in Petz 5): the crash popup over a stopped playpen, the calm window of an error
// the page went on after, Help > Report a Bug... and Online Options' Crash and bug reports, by the code both games share
// (../shared/browser-recovered-error-report.js, browser-bug-report-dialog.js, browser-error-report.js,
// browser-report-server.js, browser-report-attachments.js and browser-online-options.js). What is Oddballz's:
// - Its reports name the game: their first line is "Oddballz Reframed ..." and a line after the code says
//   "Game: Oddballz" (browser-error-report.js BROWSER_REPORT_GAMES); a download is oddballz-error-<code>.log or
//   oddballz-bug-<code>.log.
// - What a report says of the game (context()): the page's phase (for a crash, the one it failed in), the playpen's
//   update count (Tick), the browser and its window, the time since the page was mounted, the build of the server that
//   served it, and the last 24 presses on the game area and menu commands (a place in the game area, a command number).
//   Nothing stored is read for it: no egg's name, notes or values.
// - The saved game data a report may carry: the ZIP of File > Back Up... (backup.js exportOddballzBackup), made of what is
//   stored; nothing is saved or moved for it (no checkpoint of the playpen, no move of an older photo album).
// - Send report's switch and server (browser-online-options.js createBrowserReportSetting) are kept in storage, the
//   page's own preferences: under Oddballz's prefix, so they travel in its backups and its reset clears them. The default
//   server is the page's origin in a browser and the public site in the installed game, as in Petz 5. The page's own
//   server's settings (its runtime configuration's crashReports) are read once, at mount.
// - Options > Online Options... opens the shared window with the Crash and bug reports section and Disable online, and in
//   the installed game the update settings. Oddballz has no rehoming, so the window has no Rehome section.
import {createBrowserErrorReport} from '../shared/browser-error-report.js';
import {openBrowserReportWindow,createBrowserRecoveredErrorReporter} from '../shared/browser-recovered-error-report.js';
import {createBrowserReportServer} from '../shared/browser-report-server.js';
import {createBrowserReportAttachments} from '../shared/browser-report-attachments.js';
import {createBrowserReportSetting,createBrowserOnlineOptions,PUBLIC_REHOME_ORIGIN} from '../shared/browser-online-options.js';
import {createUiAvailability,loadUiConfiguration} from '../shared/ui-availability.js';
import {startBrowserBackupDownload} from '../shared/browser-back-up-now.js';
import {oddballzBackupStores} from './backup-page.js';
// The deployment keys of the two rows, Petz 5's for the same rows: a key a deployment hides takes the row away, one it
// disables greys it.
export const ODDBALLZ_ONLINE_KEYS=Object.freeze(['menu.options','menu.options.online_options','menu.online','menu.online.online_options','command.61210']);
export const ODDBALLZ_REPORT_BUG_KEYS=Object.freeze(['menu.help.report_a_bug','command.61312']);
const BREADCRUMBS=24;
// The saved game data of a report: File > Back Up...'s ZIP of what this browser stores now.
async function oddballzSavedData(win,{signal}){
 const [made,core]=await Promise.all([import('./backup.js'),import('../shared/browser-backup-core.js')]),stores=oddballzBackupStores({win});
 return(await made.exportOddballzBackup({game:stores.game,songs:stores.songs,photos:stores.photos,settings:stores.settings(core.createBackupSettingsStore),signal})).file;
}
// The page's reports. area: the game area (the windows' place, and where presses are counted); phase(): the page's
// phase; notice(text, role): the notices over the game. fetch, download and backup are the page's own unless a caller
// hands others in. Answers {setting, reports, configuration, context(), breadcrumb(), fail(error, text),
// recovered(error, where), reportBug(), openOnline()}. Nothing is shown before one of them is asked for.
export function createOddballzReports(doc,{t,win=doc?.defaultView??null,storage=null,area=null,fetch=(...args)=>win.fetch(...args),phase=()=>'idle',notice=null,now=()=>Date.now(),
 download=({name,bytes})=>{if(typeof win?.File==='function')startBrowserBackupDownload(win,new win.File([bytes],name,{type:'application/octet-stream'}),true);},backup=options=>oddballzSavedData(win,options)}={}){
 const desktop=win?.__REFRAMED_DESKTOP__===true,i18n={t},mounted=now(),breadcrumbs=[];
 const configuration=Promise.resolve().then(()=>loadUiConfiguration(fetch)).catch(()=>null);
 let buildId=null;void configuration.then(value=>{buildId=value?.buildId??value?.crashReports?.buildId??null;});
 const setting=createBrowserReportSetting({storage,desktop,defaultServer:desktop?PUBLIC_REHOME_ORIGIN:win?.location?.origin??PUBLIC_REHOME_ORIGIN,i18n});
 const reports=createBrowserReportServer({setting,configuration:configuration.then(value=>value?.crashReports??null),desktop,fetch,t});
 const timers={setTimeout:(...args)=>win.setTimeout(...args),clearTimeout:id=>win.clearTimeout(id),AbortController:win?.AbortController??globalThis.AbortController};
 const attachments=settings=>createBrowserReportAttachments({document:doc,t,configuration:settings??{},backup});
 function breadcrumb(action,fields={}){breadcrumbs.push({action,ms:now()-mounted,...fields});if(breadcrumbs.length>BREADCRUMBS)breadcrumbs.shift();}
 area?.addEventListener?.('pointerdown',event=>{const r=area.getBoundingClientRect?.();if(r&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY))breadcrumb('pointer',{x:Math.round(event.clientX-r.left),y:Math.round(event.clientY-r.top)});},{capture:true});
 area?.addEventListener?.('click',event=>{const value=event.target?.closest?.('[data-ui-command]')?.dataset?.uiCommand;if(value!==undefined&&/^\d+$/.test(value))breadcrumb('command',{command:Number(value)});},{capture:true});
 function context(){
  const environment={};
  for(const [key,read]of Object.entries({userAgent:()=>win.navigator.userAgent,platform:()=>win.navigator.platform,pixelRatio:()=>win.devicePixelRatio,crossOriginIsolated:()=>win.crossOriginIsolated===true,wasm:()=>typeof win.WebAssembly==='object',deviceMemory:()=>win.navigator.deviceMemory}))try{environment[key]=read();}catch{}
  let tick=NaN;try{tick=Number(doc.getElementById('oddballz-playpen')?.dataset?.updates);}catch{}
  return{phase:phase(),runtime:'main',snapshot:Number.isSafeInteger(tick)?{tick}:null,viewport:win?{width:win.innerWidth,height:win.innerHeight}:null,buildId,environment,elapsedMs:now()-mounted,breadcrumbs:[...breadcrumbs]};
 }
 let crashed=false,bugReport=null,online=null;
 const recovered=createBrowserRecoveredErrorReporter({document:doc,t,game:'oddballz',reports,area,context,crashed:()=>crashed,download,attachments,...timers});
 // The first failure is the one reported: its popup closes the calm window and the bug report first.
 function fail(error,text){
  if(crashed)return null;crashed=true;recovered.close();void bugReport?.then(dialog=>dialog.close({force:true})).catch(()=>{});
  return openBrowserReportWindow({document:doc,t,report:createBrowserErrorReport(error,{...context(),game:'oddballz'}),description:text,game:'oddballz',reload:()=>win.location.reload(),reports,area,download,attachments,...timers});
 }
 // Help > Report a Bug...: what the page knows as the dialog opens; the dialog's module loads at the first opening.
 function reportBug(){
  if(crashed||phase()!=='playing')return;
  const opening={...context(),now:new Date()};
  bugReport??=import('../shared/browser-bug-report-dialog.js').then(m=>m.createBrowserBugReportDialog({document:doc,i18n,game:'oddballz',intro:'oddballz.bugReport.intro',reports,area,attachments,download,...timers}));
  void bugReport.then(dialog=>{if(!crashed&&phase()==='playing')dialog.open(opening);}).catch(reason=>{bugReport=null;notice?.(t('bugReport.openFailed',{message:String(reason?.message??reason)}),'alert');globalThis.console?.error(reason);});
 }
 function openOnline(){
  online??=createBrowserOnlineOptions({container:area??doc.body,i18n,reports:setting,desktopFetch:desktop?(...args)=>win.fetch(...args):null});
  void online.open('online');
 }
 function closeOnline(){online?.close();}
 return Object.freeze({setting,reports,configuration,context,breadcrumb,fail,recovered:(error,where)=>recovered.report(error,where),reportBug,openOnline,closeOnline});
}
// Options > Online Options... and Help > Report a Bug... (the page's #oddballz-online and #oddballz-report-bug buttons,
// ODDBALLZ_MENU's rows 61611 and 61612): each row is in its menu once the deployment's settings are read, Online
// Options' from then on and Report a Bug's while the playpen runs (playing()), as Petz 5 has it only in the running
// game. changed(): the menu bar follows (app.js syncOddballzMenubar).
export function bindOddballzReportRows(doc,reports,{changed=()=>{}}={}){
 const online=doc.getElementById('oddballz-online'),bug=doc.getElementById('oddballz-report-bug');
 let policy=null,playing=false;
 function sync(){
  if(!policy)return;
  if(online){online.hidden=ODDBALLZ_ONLINE_KEYS.some(policy.hidden);online.disabled=!ODDBALLZ_ONLINE_KEYS.every(policy.allowed);}
  if(bug){bug.hidden=!playing||ODDBALLZ_REPORT_BUG_KEYS.some(policy.hidden);bug.disabled=!ODDBALLZ_REPORT_BUG_KEYS.every(policy.allowed);}
  changed();
 }
 online?.addEventListener('click',()=>{if(!online.hidden&&!online.disabled)reports.openOnline();});
 bug?.addEventListener('click',()=>{if(!bug.hidden&&!bug.disabled)reports.reportBug();});
 void reports.configuration.then(value=>{if(value){policy=createUiAvailability(value);sync();}});
 return Object.freeze({playing(){playing=true;sync();}});
}
