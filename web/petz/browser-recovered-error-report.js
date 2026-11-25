import {createBrowserCrashDialog} from '../shared/browser-crash-dialog.js';
import {createBrowserRecoveredErrors} from '../shared/browser-recovered-errors.js';
import {createBrowserCrashAttachments} from './browser-crash-attachments.js';
import {createBrowserErrorReport,bindBrowserErrorReportUpload} from './browser-error-report.js';
// Petz 5's report of an error the game recovered from (port addition): the crash window's calm form
// (shared/browser-crash-dialog.js) with a recovered error report (browser-error-report.js, kind 'recovered', code
// ERR-), under the shared rules (shared/browser-recovered-errors.js: one window per kind of error, one at a time,
// never over the crash window). report(reason, where) is called by the page (native-application-page.js) for a port
// error it caught while the game goes on; where says where it was caught and is written in the report.
// Each window is made for its report: its Copy, Download and Send act on that report, as the crash window's do on the
// crash's; the picture is taken as the window opens, the saved game data ZIP when Send asks for it, and both start
// unticked. Send appears only where the server takes reports. context() gives what the page knows at that moment
// (the crash report's context); crashed() is true once the page has failed. close() takes an open window away.
export function createBrowserRecoveredErrorReporter({document:doc,t,configuration=null,area=null,context=()=>({}),crashed=()=>false,download=()=>{},
 attachments:makeAttachments=()=>createBrowserCrashAttachments({document:doc,t,configuration:configuration??{}}),
 fetch:send=(...args)=>doc.defaultView.fetch(...args),setTimeout:schedule=(...args)=>doc.defaultView.setTimeout(...args),clearTimeout:unschedule=id=>doc.defaultView.clearTimeout(id),AbortController:Controller=doc.defaultView?.AbortController??globalThis.AbortController}={}){
 const view=doc.defaultView;
 function open(reason,where){
  const report=createBrowserErrorReport(reason,{...context(),kind:'recovered',caught:where}),evidence=makeAttachments();
  const calm=createBrowserCrashDialog({document:doc,t,configuration,area,calm:true,onClose:()=>evidence.dispose()});
  bindBrowserErrorReportUpload({button:calm.send,status:calm.status,t,configuration,getReport:()=>report,onPending:value=>calm.setPending(value),
   getAttachments:({signal}={})=>evidence.prepare(calm.selections(),{signal}),fetch:send,setTimeout:schedule,clearTimeout:unschedule,AbortController:Controller});
  calm.download.addEventListener('click',()=>download({name:`petz-error-${report.code}.log`,bytes:new TextEncoder().encode(report.text)}));
  calm.copy.addEventListener('click',async()=>{try{if(typeof view?.navigator?.clipboard?.writeText!=='function')throw Error('Clipboard unavailable');await view.navigator.clipboard.writeText(report.text);calm.status.textContent=t('error.copied');}catch{calm.details.open=true;calm.text.focus();calm.text.select();calm.status.textContent=t('error.copyManual');}});
  if(configuration?.enabled===true&&configuration.screenshotEnabled===true)evidence.capture(area);
  calm.show(report,t('error.recovered',{code:report.code,message:report.message}));
  return calm;
 }
 return createBrowserRecoveredErrors({open,crashed,document:doc});
}
