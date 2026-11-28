import {createBrowserCrashDialog} from './browser-crash-dialog.js';
import {createBrowserRecoveredErrors} from './browser-recovered-errors.js';
import {createBrowserReportAttachments} from './browser-report-attachments.js';
import {createBrowserErrorReport,bindBrowserErrorReportUpload,BROWSER_REPORT_GAMES} from './browser-error-report.js';
import {browserReportServerOf} from './browser-report-server.js';
// A report window of either game (port addition for Oddballz): the crash window (browser-crash-dialog.js), or with calm
// its form for an error the game recovered from, made for one report (browser-error-report.js). Its Copy, Download and
// Send act on that report; the picture is taken once the window knows its report server's settings, the saved game data
// ZIP when Send asks for it, and both start unticked. Send appears only where the report server takes reports: reports,
// the page's report server (browser-report-server.js), is asked as the window opens. attachments(settings) makes the
// window's attachments owner for those settings: the game's own (Petz 5's petz/browser-crash-attachments.js, Oddballz's
// oddballz/reports-page.js), else the picture alone. description is the sentence above the report; game names the
// report's game for its file name (BROWSER_REPORT_GAMES). The crash form has Reload game (reload); the calm form has its
// close box and closes once (onClose). Answers the window (browser-crash-dialog.js).
export function openBrowserReportWindow({document:doc,t,report,description,game='petz',calm=false,reload,onClose=null,reports,area=null,download=()=>{},attachments:makeAttachments=null,
 setTimeout:schedule=(...args)=>doc.defaultView.setTimeout(...args),clearTimeout:unschedule=id=>doc.defaultView.clearTimeout(id),AbortController:Controller=doc.defaultView?.AbortController??globalThis.AbortController}){
 const view=doc.defaultView,made=makeAttachments??(taken=>createBrowserReportAttachments({document:doc,t,configuration:taken??{}}));let target=null,evidence=null,closed=false;
 const popup=createBrowserCrashDialog({document:doc,t,area,calm,reload,onClose:()=>{closed=true;evidence?.dispose();onClose?.();}});
 const upload=bindBrowserErrorReportUpload({button:popup.send,status:popup.status,t,configuration:()=>target?.configuration,getReport:()=>report,onPending:value=>popup.setPending(value),
  getAttachments:({signal}={})=>evidence.prepare(popup.selections(),{signal}),fetch:(...args)=>target.fetch(...args),setTimeout:schedule,clearTimeout:unschedule,AbortController:Controller});
 popup.download.addEventListener('click',()=>download({name:`${BROWSER_REPORT_GAMES[game].file}-error-${report.code}.log`,bytes:new TextEncoder().encode(report.text)}));
 popup.copy.addEventListener('click',async()=>{try{if(typeof view?.navigator?.clipboard?.writeText!=='function')throw Error('Clipboard unavailable');await view.navigator.clipboard.writeText(report.text);popup.status.textContent=t('error.copied');}catch{popup.details.open=true;popup.text.focus();popup.text.select();popup.status.textContent=t('error.copyManual');}});
 popup.show(report,description);
 reports.lookup(value=>{
  if(closed)return;target=value;evidence=made(value.configuration);popup.offer(value.configuration);upload.refresh();
  if(value.configuration?.enabled===true&&value.configuration.screenshotEnabled===true)evidence.capture(area);
 },text=>{if(!closed)popup.status.textContent=text;});
 return popup;
}
// The report of an error the game recovered from (port addition, both games): the calm report window above with a
// recovered error report (kind 'recovered', code ERR-), under the shared rules (browser-recovered-errors.js: one window
// per kind of error, one at a time, never over the crash window). report(reason, where) is called by the page for a
// port error it caught while the game goes on; where says where it was caught and is written in the report. Without
// reports the windows use configuration and fetch. context() gives what the page knows at that moment (the crash
// report's context); crashed() is true once the page has failed. close() takes an open window away.
export function createBrowserRecoveredErrorReporter({document:doc,t,game='petz',configuration=null,reports=null,area=null,context=()=>({}),crashed=()=>false,download=()=>{},attachments=null,
 fetch:send=(...args)=>doc.defaultView.fetch(...args),setTimeout:schedule=(...args)=>doc.defaultView.setTimeout(...args),clearTimeout:unschedule=id=>doc.defaultView.clearTimeout(id),AbortController:Controller=doc.defaultView?.AbortController??globalThis.AbortController}={}){
 const server=reports??browserReportServerOf(configuration,send);
 function open(reason,where){
  const report=createBrowserErrorReport(reason,{...context(),game,kind:'recovered',caught:where});
  return openBrowserReportWindow({document:doc,t,report,description:t('error.recovered',{code:report.code,message:report.message}),game,calm:true,reports:server,area,download,attachments,
   setTimeout:schedule,clearTimeout:unschedule,AbortController:Controller});
 }
 return createBrowserRecoveredErrors({open,crashed,document:doc});
}
