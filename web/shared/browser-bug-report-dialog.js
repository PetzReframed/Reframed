import {smallGameControlsMedia} from './browser-game-area.js';
import {installBrowserCrashDialogStyle} from './browser-crash-dialog.js';
import {browserCaptionMove,browserDialogArea} from './browser-classic-dialog-style.js';
import {browserWindowGrip} from './browser-window-resize.js';
import {createBrowserErrorReport,bindBrowserErrorReportUpload,cleanBrowserBugText,BROWSER_BUG_REPORT_LIMITS,BROWSER_REPORT_GAMES} from './browser-error-report.js';
import {browserReportServerOf} from './browser-report-server.js';
// Help > Report a Bug... (port addition, both games: Petz 5's Help menu row is petz/browser-help-content.js's, Oddballz's
// is oddballz/reports-page.js's). game names the report's game (browser-error-report.js BROWSER_REPORT_GAMES: its first
// line and its file name) and intro the catalogue key of the line that says what the report holds. The player says what
// went wrong in a dialog with the crash popup's look (browser-crash-dialog.js): "What happened?" (required), what they
// expected and the steps to make it happen again (optional), then Copy report, Download report (.log) or Send report.
// The report is a crash report's (browser-error-report.js, kind 'bug'): open(context) is given what the page knows when
// the dialog opens (game state, recent actions, room, runtime, browser and device, and the time), and the answers are
// added as they are typed; Report details shows the text that is copied, downloaded and sent. Send works as the crash
// popup's: shown only when the report server takes reports, and nothing is sent before it is pressed. reports, the
// page's report server (browser-report-server.js), is asked as the dialog opens; without it the dialog uses
// configuration and fetch. With the server's attachment switches on, the player may add the picture of the game taken
// once the server's settings are known (at once for the page's own server; shown small) and the saved game data ZIP the
// crash popup offers, measured then so that its size is shown (that ZIP is the one sent); both start unticked.
// attachments is their owner, or a function that makes one for the server's settings at each opening. The game keeps
// running under the modal dialog. Its keys and pointer events stay in the
// dialog: Petz 5's input owners listen on the document (browser-application-input-platform.js,
// browser-application-client-input.js; in the worker runtime the page's stubs of them, which hold a key for the worker),
// and Oddballz's playpen takes no press over an open dialog (oddballz/app.js bindOddballzPlaypenPointer),
// so typing and clicks here never reach the game, and a key pressed while nothing in the dialog has focus is stopped
// before the document as well. It has the port windows' size grip (browser-window-resize.js): "What happened?" takes
// the added height, and once the grip has been pressed the dialog keeps its place instead of being centred again on
// each change of its size.
const OWN=['keydown','keyup','keypress','pointerdown','pointerup','pointermove','pointercancel','mousedown','mouseup','mousemove','click','dblclick','contextmenu','wheel'],KEYS=['keydown','keyup','keypress'],MARGIN=12;
const styled=new WeakSet();
function installStyle(doc){
 installBrowserCrashDialogStyle(doc);const view=doc.defaultView;if(styled.has(doc)||typeof view?.CSSStyleSheet!=='function')return;
 const sheet=new view.CSSStyleSheet();sheet.replaceSync(`.petz-bug-dialog.nd-window .nd-caption.nd-has-close{padding-right:21px}.petz-bug-dialog.nd-window .petz-bug-field{display:flex;flex-direction:column;align-items:stretch;gap:2px;margin-top:8px}.petz-bug-dialog.nd-window textarea.petz-bug-answer{min-height:0;font:inherit;line-height:16px;resize:vertical}.petz-bug-dialog.nd-window .petz-bug-choice{flex-wrap:wrap;margin-top:6px}.petz-bug-dialog.nd-window .petz-bug-choice>span{flex:1 1 160px}.petz-bug-dialog.nd-window .petz-bug-preview{position:static;flex:none;max-width:120px;max-height:90px;outline:1px solid #808080}.petz-bug-dialog.nd-window .petz-bug-note{margin:10px 0 0}
.petz-bug-dialog.nd-window .petz-bug-field [role=alert]:not(:empty){margin-inline-start:6px;color:#a00000}
.petz-bug-dialog.nd-window summary{display:list-item;list-style:revert;list-style-position:inside;font:inherit}
.petz-bug-dialog.nd-window [role=status]:empty{display:none}
${smallGameControlsMedia(doc.defaultView)}{.petz-bug-dialog.nd-window .nd-caption.nd-has-close{padding-right:52px}.petz-bug-dialog.nd-window .nd-close,.petz-bug-dialog.nd-window .nd-close:hover:not(:disabled){top:0;right:0;width:44px;height:44px;background-position:18px 18px}.petz-bug-dialog.nd-window .petz-bug-field{gap:4px}.petz-bug-dialog.nd-window textarea.petz-bug-answer{font-size:16px;line-height:22px}}`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];styled.add(doc);
}
// The saved game ZIP's size as its check box says it: whole kilobytes below a megabyte, else megabytes to one decimal.
export function browserBugReportSize(bytes,t){return bytes<1048576?t('bugReport.sizeKb',{size:Math.max(1,Math.ceil(bytes/1024))}):t('bugReport.sizeMb',{size:(bytes/1048576).toFixed(1)});}
const decodedBytes=value=>value.length/4*3-(value.endsWith('==')?2:value.endsWith('=')?1:0);
export function createBrowserBugReportDialog({document:doc,i18n,game='petz',intro='bugReport.intro',configuration=null,reports=null,area=null,attachments=null,download=()=>{},fetch:send=(...args)=>doc.defaultView.fetch(...args),setTimeout:schedule=(...args)=>doc.defaultView.setTimeout(...args),clearTimeout:unschedule=id=>doc.defaultView.clearTimeout(id),AbortController:Controller=doc.defaultView?.AbortController??globalThis.AbortController}={}){
 const {t}=i18n,view=doc.defaultView,server=reports??browserReportServerOf(configuration,send);let active=null,settling=Promise.resolve();
 const node=(tag,text,className)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
 // Inside the visible part of the page (an open on-screen keyboard leaves less of it), centred on the game area, with the
 // field being typed in scrolled into view.
 function place(s){
  const {dialog}=s;if(!dialog.open)return;const v=view.visualViewport,width=v?.width??view.innerWidth,height=v?.height??view.innerHeight,x=v?.offsetLeft??0,y=v?.offsetTop??0;
  if(!(width>0&&height>0))return;
  Object.assign(dialog.style,{maxWidth:Math.max(80,Math.floor(width-2*MARGIN))+'px',maxHeight:Math.max(80,Math.floor(height-2*MARGIN))+'px'});
  const box=dialog.getBoundingClientRect(),r=area?.getBoundingClientRect?.(),left=Math.max(x,r?.left??x),top=Math.max(y,r?.top??y),right=Math.min(x+width,r?.right??x+width),bottom=Math.min(y+height,r?.bottom??y+height);
  const cx=right>left?(left+right)/2:x+width/2,cy=bottom>top?(top+bottom)/2:y+height/2;
  // A dialog sized by its grip keeps its top-left corner where the grip leaves it.
  if(!s.sized)Object.assign(dialog.style,{position:'fixed',margin:'0',left:Math.max(x+MARGIN,Math.min(x+width-box.width-MARGIN,cx-box.width/2))+'px',top:Math.max(y+MARGIN,Math.min(y+height-box.height-MARGIN,cy-box.height/2))+'px'});
  reveal(s,doc.activeElement);
 }
 function reveal({dialog},target){
  if(!target||target===dialog||!dialog.contains?.(target)||!target.matches?.('textarea,input'))return;
  const d=dialog.getBoundingClientRect(),r=target.getBoundingClientRect();
  if(r.bottom>d.bottom-MARGIN)dialog.scrollTop+=Math.min(r.bottom-d.bottom+MARGIN,r.top-d.top-MARGIN);else if(r.top<d.top+MARGIN)dialog.scrollTop-=d.top+MARGIN-r.top;
 }
 // context: createBrowserErrorReport's options as the dialog opens (now included). Each opening is a new report.
 function open(context={}){
  close({force:true,restore:false});installStyle(doc);
  const previous=doc.activeElement,dialog=node('dialog',undefined,'petz-crash-dialog petz-bug-dialog nd-window nd-frame3'),caption=node('h2',t('bugReport.title'),'nd-caption nd-has-close'),closer=node('button',undefined,'nd-close'),body=node('div',undefined,'petz-crash-body');
  dialog.setAttribute('aria-label',t('bugReport.title'));dialog.setAttribute('aria-modal','true');dialog.dataset.bugReport='true';dialog.tabIndex=-1;
  closer.type='button';closer.tabIndex=-1;closer.setAttribute('aria-label',t('dialog.closeWindow'));caption.append(closer);dialog.append(caption,body);browserCaptionMove(caption,dialog,{area:()=>browserDialogArea(doc,()=>area),buttons:[closer]}); //moved by its caption, as the port's other windows
  body.append(node('p',t(intro)));
  const warning=node('span','');warning.id='petz-bug-happened-warning';warning.setAttribute('role','alert');
  const field=(key,label,rows)=>{
   const row=node('label',undefined,'petz-bug-field'),title=node('span',label),input=node('textarea',undefined,'nd-edit nd-sunken petz-bug-answer');
   input.rows=rows;input.maxLength=BROWSER_BUG_REPORT_LIMITS[key];input.dataset.bugAnswer=key;
   if(key==='happened'){title.append(warning);input.setAttribute('aria-label',label);input.setAttribute('aria-describedby',warning.id);}
   row.append(title,input);body.append(row);return input;
  };
  const happened=field('happened',t('bugReport.happened'),4),expected=field('expected',t('bugReport.expected'),2),steps=field('steps',t('bugReport.steps'),3);happened.required=true;happened.setAttribute('aria-required','true');
  const s={dialog,previous,pending:false,sent:false,sized:false,measure:null,listeners:[],observer:null,attachments:null,target:null},choices={},offered=node('div');let measured=null,measuredReady=false;
  happened.dataset.windowGrow='true';browserWindowGrip(dialog,{area:()=>browserDialogArea(doc,()=>area)}).addEventListener('pointerdown',event=>{if(event.button===0)s.sized=true;});
  const note=node('p','','petz-bug-note'),actions=node('div',undefined,'petz-crash-actions'),copy=node('button',t('bugReport.copy'),'nd-push'),save=node('button',t('error.download'),'nd-push'),submit=node('button',t('error.send'),'nd-push'),cancel=node('button',t('bugReport.cancel'),'nd-push');
  const status=node('p'),details=node('details'),text=node('textarea',undefined,'nd-edit nd-sunken');for(const button of [copy,save,submit,cancel])button.type='button';
  status.setAttribute('role','status');text.readOnly=true;text.rows=10;text.setAttribute('aria-label',t('aria.bugReport'));actions.append(copy,save,submit,cancel);details.append(node('summary',t('bugReport.details')),text);body.append(offered,details,note,status,actions);
  // The report server's target (browser-report-server.js): the picture and the saved game ZIP, offered as the crash
  // popup offers them, the note and Send. With the page's own server at once, with another one when it answers.
  function offer(target){
   const settings=target.configuration,uploads=settings?.enabled===true,files=typeof attachments==='function'?attachments(settings):attachments;s.target=target;s.attachments=files;
   if(uploads&&settings.screenshotEnabled===true&&files?.capture(area).available){
    const row=node('label',undefined,'petz-bug-choice'),input=node('input'),preview=node('canvas',undefined,'petz-bug-preview');input.type='checkbox';input.dataset.bugAttachment='screenshot';preview.setAttribute('role','img');preview.setAttribute('aria-label',t('bugReport.picture'));files.preview(preview,160,120);
    row.append(input,node('span',t('bugReport.includePicture')),preview);offered.append(row);choices.screenshot=input;
   }
   if(uploads&&settings.savedDataEnabled===true&&files){
    const row=node('label',undefined,'petz-bug-choice'),input=node('input'),label=node('span',t('bugReport.measuringSavedData'));input.type='checkbox';input.disabled=true;input.dataset.bugAttachment='savedData';row.append(input,label);offered.append(row);choices.savedData=input;
    const measuring=new Controller();s.measure=measuring;
    measured=settling.then(()=>files.prepare({savedData:true},{signal:measuring.signal})).then(result=>{if(active===s){label.textContent=t('bugReport.includeSavedData',{size:browserBugReportSize(decodedBytes(result.savedData),t)});measuredReady=true;input.disabled=s.pending||s.sent;}return result.savedData;},reason=>{if(active===s)label.textContent=t('bugReport.savedDataUnavailable',{message:String(reason?.message??reason)});return null;});
    settling=measured.then(()=>{},()=>{});
   }
   // Switched off in Online Options, the note says so; a server that takes no reports, as before.
   note.textContent=t(uploads?'bugReport.sendNote':target.off?'bugReport.reportsOff':'bugReport.uploadsOff');upload.refresh();
  }
  const report=()=>createBrowserErrorReport(null,{...context,game,kind:'bug',bug:{happened:happened.value,expected:expected.value,steps:steps.value}});
  // "What happened?" is required before the report is copied, downloaded or sent.
  const hasAnswer=()=>cleanBrowserBugText(happened.value,BROWSER_BUG_REPORT_LIMITS.happened);
  const ready=()=>{
   if(hasAnswer())return true;
   happened.setAttribute('aria-invalid','true');status.textContent='';warning.textContent=t('bugReport.needHappened');happened.focus();return false;
  };
  const refresh=()=>{text.value=report().text;};for(const input of [happened,expected,steps])input.addEventListener('input',refresh);refresh();
  happened.addEventListener('input',()=>{
   if(warning.textContent&&hasAnswer()){warning.textContent='';happened.removeAttribute('aria-invalid');}
  });
  text.addEventListener('click',()=>text.select());
  copy.addEventListener('click',async()=>{if(!ready())return;const current=report();text.value=current.text;try{if(typeof view.navigator?.clipboard?.writeText!=='function')throw Error('Clipboard unavailable');await view.navigator.clipboard.writeText(current.text);status.textContent=t('error.copied');}catch{details.open=true;text.focus();text.select();status.textContent=t('error.copyManual');}});
  save.addEventListener('click',()=>{if(!ready())return;const current=report();download({name:`${BROWSER_REPORT_GAMES[game].file}-bug-${current.code}.log`,bytes:new TextEncoder().encode(current.text)});});
  const upload=bindBrowserErrorReportUpload({button:submit,status,t,configuration:()=>s.target?.configuration,getReport:report,ready,sentMessage:'bugReport.sent',fetch:(...args)=>s.target.fetch(...args),setTimeout:schedule,clearTimeout:unschedule,AbortController:Controller,
   // No box offered or none ticked: the report alone.
   getAttachments:async({signal}={})=>{const chosen={screenshot:choices.screenshot?.checked===true,savedData:choices.savedData?.checked===true};if(!chosen.screenshot&&!chosen.savedData)return{};if(measured)await measured;signal?.throwIfAborted();const result=chosen.screenshot?await s.attachments.prepare({screenshot:true},{signal}):{};if(chosen.savedData){const value=await measured;if(!value)throw Error(t('bugReport.savedDataMissing'));result.savedData=value;}return result;},
   // While it sends, and once it is sent, the answers stay as sent; the report can still be copied or downloaded.
   // Once it is sent there is nothing to cancel: Cancel goes, and the caption's close box and Escape close the dialog.
   onPending:value=>{s.pending=value;if(!value)s.sent=submit.disabled;const locked=value||s.sent;for(const input of [happened,expected,steps])input.readOnly=locked;for(const input of Object.values(choices))input.disabled=locked||input===choices.savedData&&!measuredReady;cancel.disabled=closer.disabled=value;if(s.sent)cancel.hidden=true;}});
  cancel.addEventListener('click',()=>close());closer.addEventListener('click',()=>close());dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  const stop=event=>event.stopPropagation(),guard=event=>{let inside=false;try{inside=dialog.contains(event.target);}catch{}if(!inside)event.stopPropagation();},onResize=()=>place(s);
  for(const type of OWN)dialog.addEventListener(type,stop,{passive:true});
  for(const [target,type,fn,capture]of [...KEYS.map(type=>[view,type,guard,true]),[view,'resize',onResize,false],[view.visualViewport,'resize',onResize,false],[view.visualViewport,'scroll',onResize,false]])if(target?.addEventListener){target.addEventListener(type,fn,capture);s.listeners.push([target,type,fn,capture]);}
  dialog.addEventListener('focusin',event=>reveal(s,event.target));details.addEventListener('toggle',onResize);
  // Placed in the next frame, not in the observer's callback: a size change made there can end in a "loop" error event,
  // which the page takes for a game failure.
  s.observer=typeof view.ResizeObserver==='function'?new view.ResizeObserver(()=>view.requestAnimationFrame(onResize)):null;s.observer?.observe(dialog);
  Object.assign(s,{caption,closer,happened,expected,steps,choices,note,copy,download:save,send:submit,cancel,status,details,text,report});active=s;
  // While another server is asked, the note says so; it then says the server takes no report from here, if so.
  server.lookup(target=>{if(active===s)offer(target);},said=>{if(active===s&&said)note.textContent=said;});
  doc.body.append(dialog);if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  place(s);happened.focus({preventScroll:true});reveal(s,happened);return s;
 }
 // Cancel, the caption's close box and Escape close it, except while it sends; force (the game failed or closed) always does.
 function close({force=false,restore=true}={}){
  const s=active;if(!s||s.pending&&!force)return false;active=null;s.measure?.abort();s.observer?.disconnect();for(const [target,type,fn,capture]of s.listeners)target.removeEventListener(type,fn,capture);
  if(s.dialog.open)s.dialog.close();s.dialog.remove();s.attachments?.dispose();if(restore&&!force&&s.previous?.isConnected)s.previous.focus?.({preventScroll:true});return true;
 }
 return Object.freeze({open,close,get active(){return active;}});
}
