// The rules of the calm report window (port addition; the crash window's calm form, browser-crash-dialog.js), shared by
// both games. An error the game recovered from is one the port caught while the game goes on (which errors, and which
// are left to the original's debug output: interface/page-and-windows.md in the docs). report(reason, where)
// asks for a window; open(reason, where), given by the page, makes one for that report and answers it (an object
// with its dialog and close()), or null.
// - One window per kind of error per page: a kind is where it was caught, the error's name and its first stack frame
//   (its message when it has none), so the same error again does not open it again.
// - Never more than one at a time: an error while one is open is not shown and not counted, so it can open later.
// - Never over the crash window: nothing opens while the page has failed (crashed()) or a crash window is open in the
//   document; a page that fails calls close() first.
// - A cancelled operation (AbortError) and storage that is full (QuotaExceededError) are no defects: never a window.
// report answers whether a window opened. Nothing here throws: it runs inside the page's error handlers.
const read=(object,key)=>{try{return object?.[key];}catch{return undefined;}};
const said=value=>{try{return String(value);}catch{return '';}};
export const BROWSER_RECOVERED_ERROR_IGNORED=Object.freeze(['AbortError','QuotaExceededError']);
// A stack frame as V8 writes it ("    at f (file.js:1:2)") or as SpiderMonkey and JavaScriptCore do ("f@file.js:1:2").
const FRAME=/^\s*at\s|^[^\s@]*@\S+:\d+:\d+$/;
export function browserRecoveredErrorKind(reason,where=''){
 const name=said(read(reason,'name')??'Error'),stack=read(reason,'stack'),frame=typeof stack==='string'?stack.split('\n').find(line=>FRAME.test(line))?.trim()??'':'';
 return [said(where),name,frame||said(read(reason,'message')??reason)].join('\n');
}
export function createBrowserRecoveredErrors({open,crashed=()=>false,document:doc=null}){
 const seen=new Set();let active=null;
 const shown=()=>{try{return active?.dialog?.open===true;}catch{return false;}};
 const crashShown=()=>{try{return Boolean(doc?.querySelector?.('dialog.petz-crash-dialog[open]:not([data-recovered-error])'));}catch{return false;}};
 return Object.freeze({
  report(reason,where=''){
   try{
    if(BROWSER_RECOVERED_ERROR_IGNORED.includes(read(reason,'name'))||crashed()||crashShown()||shown())return false;
    const kind=browserRecoveredErrorKind(reason,where);if(seen.has(kind))return false;seen.add(kind);
    active=open(reason,where)??null;return shown();
   }catch{active=null;return false;}
  },
  close(){const own=active;active=null;try{own?.close?.();}catch{}},
  get shown(){return shown();}
 });
}
