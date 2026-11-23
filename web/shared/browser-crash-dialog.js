import {installClassicDialogStyle,browserCaptionMove,browserDialogArea} from './browser-classic-dialog-style.js';
// Browser-owned crash report modal. Native dialogs remain intact beneath the
// top-layer dialog. Reload starts a fresh page; the failed game stays stopped.
const styled=new WeakSet();
// The popup's look, one constructed sheet per document; the bug report dialog (browser-bug-report-dialog.js) has it too.
export function installBrowserCrashDialogStyle(doc){
 const view=doc.defaultView;
 if(!styled.has(doc)&&typeof view?.CSSStyleSheet==='function'){
  installClassicDialogStyle(doc);const sheet=new view.CSSStyleSheet();sheet.replaceSync(`dialog.petz-crash-dialog.nd-window{box-sizing:border-box;width:min(580px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;margin:auto;padding:3px;line-height:13px}.petz-crash-dialog.nd-window .nd-caption{position:relative;margin-bottom:1px}.petz-crash-body{padding:7px 10px 10px}.petz-crash-dialog.nd-window p{overflow-wrap:anywhere}.petz-crash-dialog.nd-window .petz-crash-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.petz-crash-dialog.nd-window .nd-push,.petz-crash-dialog.nd-window .nd-push:hover:not(:disabled){min-width:75px;min-height:23px;padding:3px 10px;white-space:normal}.petz-crash-dialog.nd-window label{display:flex;align-items:center;gap:5px;min-height:23px}.petz-crash-dialog.nd-window textarea{width:100%;min-height:180px;box-sizing:border-box;font:12px/1.4 monospace}.petz-crash-dialog.nd-window details{margin-top:10px}.petz-crash-dialog.nd-window summary{cursor:pointer;padding:3px 0}.petz-crash-dialog.nd-window [hidden]{display:none!important}@media(max-width:1055px){dialog.petz-crash-dialog.nd-window{font-size:16px;line-height:22px}.petz-crash-dialog.nd-window .nd-caption{font-size:16px;height:auto;min-height:44px;line-height:22px;padding:10px 8px;white-space:normal}.petz-crash-dialog.nd-window .nd-push,.petz-crash-dialog.nd-window .nd-push:hover:not(:disabled){min-height:44px;padding:9px 12px}.petz-crash-dialog.nd-window label{min-height:44px;gap:8px}.petz-crash-dialog.nd-window summary{min-height:44px;box-sizing:border-box;padding:10px 0}.petz-crash-dialog.nd-window textarea{font-size:14px}}`);
  doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];styled.add(doc);
 }
}
export function createBrowserCrashDialog({document:doc,t,configuration,area=null,reload=()=>doc.defaultView.location.reload()}={}) {
 const view=doc.defaultView;
 installBrowserCrashDialogStyle(doc);
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text)e.textContent=text;return e;};
 const dialog=node('dialog'),title=node('h2',t('error.modalTitle')),message=node('p'),actions=node('div'),copy=node('button',t('error.copy')),download=node('button',t('error.download')),send=node('button',t('error.send')),reloadGame=node('button',t('error.reloadGame')),status=node('p'),details=node('details'),summary=node('summary',t('error.details')),text=node('textarea');
 dialog.className='petz-crash-dialog nd-window nd-frame3';dialog.setAttribute('aria-label',t('aria.errorPanel'));dialog.setAttribute('aria-modal','true');dialog.setAttribute('closedby','none');dialog.addEventListener('cancel',event=>event.preventDefault());actions.className='petz-crash-actions';status.setAttribute('role','status');text.readOnly=true;text.rows=10;text.setAttribute('aria-label',t('aria.errorReport'));
 for(const button of [reloadGame,copy,download,send])button.type='button';
 const choices={},body=node('div');body.className='petz-crash-body';title.className='nd-caption';for(const button of [reloadGame,copy,download,send])button.className='nd-push';text.className='nd-edit nd-sunken';
 dialog.append(title,body);body.append(message);browserCaptionMove(title,dialog,{area:()=>browserDialogArea(doc,()=>area)}); //moved by its caption, as the port's other windows
 for(const [key,flag,label]of [['screenshot','screenshotEnabled','error.includeScreenshot'],['savedData','savedDataEnabled','error.includeSavedData']])if(configuration?.enabled===true&&configuration[flag]===true){const row=node('label'),input=node('input');input.type='checkbox';input.checked=false;row.append(input,node('span',t(label)));body.append(row);choices[key]=input;}
 actions.append(reloadGame,copy,download,send);details.append(summary,text);
 // What this browser offers the game, for a player to open and send (diagnostics.html).
 const diagnostics=node('a',t('capability.diagnostics'));diagnostics.href='/petz/diagnostics.html';diagnostics.target='_blank';diagnostics.rel='noopener';
 body.append(actions,status,diagnostics,details);
 let reloading=false;reloadGame.addEventListener('click',()=>{if(reloading)return;reloading=true;reloadGame.disabled=true;reload();});text.addEventListener('click',()=>text.select());
 function position(){
  if(!dialog.open||typeof area?.getBoundingClientRect!=='function'||typeof dialog.getBoundingClientRect!=='function')return;
  const width=view.innerWidth,height=view.innerHeight,r=area.getBoundingClientRect();
  if(!(width>0&&height>0))return;
  const left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(width,r.right),bottom=Math.min(height,r.bottom);
  const cx=right>left?(left+right)/2:width/2,cy=bottom>top?(top+bottom)/2:height/2;
  const box=dialog.getBoundingClientRect(),x=Math.max(12,Math.min(width-box.width-12,cx-box.width/2)),y=Math.max(12,Math.min(height-box.height-12,cy-box.height/2));
  Object.assign(dialog.style,{position:'fixed',margin:'0',left:`${x}px`,top:`${y}px`});
 }
 view?.addEventListener?.('resize',position);
 details.addEventListener('toggle',position);
 const resize=typeof view?.ResizeObserver==='function'?new view.ResizeObserver(position):null;resize?.observe(dialog);
 const open=()=>{if(dialog.parentNode!==doc.body)doc.body.append(dialog);if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}position();reloadGame.focus();}; //a browser without modal dialogs still shows the report
 return Object.freeze({dialog,reload:reloadGame,copy,download,send,status,details,text,
  show(report,description){for(const input of Object.values(choices))input.checked=false;message.textContent=description;text.value=report.text;status.textContent='';details.open=false;open();},
  setPending(value){for(const input of Object.values(choices))input.disabled=value===true;},
  open,selections:()=>Object.freeze({screenshot:choices.screenshot?.checked===true,savedData:choices.savedData?.checked===true}),
  dispose(){resize?.disconnect();view?.removeEventListener?.('resize',position);if(dialog.open)dialog.close();dialog.remove();}
 });
}
