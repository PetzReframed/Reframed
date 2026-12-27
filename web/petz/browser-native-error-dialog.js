import {smallGameControlsMedia} from '../shared/browser-game-area.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {installClassicDialogStyle,classicMessageIcon,browserCaptionMove,browserDialogInGameArea} from '../shared/browser-classic-dialog-style.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
const responsiveDocuments=new WeakSet();
function installErrorDialogStyle(doc){
 installClassicDialogStyle(doc);if(responsiveDocuments.has(doc))return;
 const sheet=new doc.defaultView.CSSStyleSheet();
 // Only browser MessageBox surfaces adapt; desktop and resource dialogs keep their metrics.
 sheet.replaceSync(`${smallGameControlsMedia(doc.defaultView)}{
 dialog[data-native-error-dialog]{box-sizing:border-box;width:480px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);overflow:auto;font-size:16px;line-height:22px}
 dialog[data-native-error-dialog] .nd-caption{height:auto;min-height:48px;padding:12px 52px 12px 8px;font-size:16px;line-height:22px;white-space:normal;overflow-wrap:anywhere}
 dialog[data-native-error-dialog] .nd-close,dialog[data-native-error-dialog] .nd-close:hover:not(:disabled){width:44px;height:44px;background-position:18px 18px}
 dialog[data-native-error-dialog] .nd-close:active:not(:disabled){background-position:19px 19px}
 dialog[data-native-error-dialog] .nd-msg-body{max-width:none;padding:12px;gap:12px}
 dialog[data-native-error-dialog] .nd-msg-text{min-width:0;font:inherit;line-height:22px;overflow-wrap:anywhere}
 dialog[data-native-error-dialog] .nd-msg-checks,dialog[data-native-error-dialog] .nd-msg-checks[data-no-icon]{padding:4px 12px 0;gap:4px}
 dialog[data-native-error-dialog] .nd-msg-check{min-height:44px;gap:10px;line-height:22px;overflow-wrap:anywhere}
 dialog[data-native-error-dialog] .nd-msg-buttons{flex-wrap:wrap;padding:12px;gap:8px}
 dialog[data-native-error-dialog] .nd-push,dialog[data-native-error-dialog] .nd-push:hover:not(:disabled){font:inherit;line-height:22px;min-height:44px;height:auto;min-width:96px;max-width:100%;padding:10px 12px;white-space:normal}
 dialog[data-native-error-dialog] .nd-msg-buttons .nd-push{flex:1 1 96px;width:auto;height:auto}
 }`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];responsiveDocuments.add(doc);
}
// Win32 MB_RETRYCANCEL, MB_OKCANCEL, MB_OK and MB_YESNO use an owned DOM modal. The native save
// continuation resumes only after an explicit user choice, including Escape.
// It is drawn as a classic message box: caption with a close button (disabled
// for MB_YESNO, else the same as Cancel or OK), the MB_ICONMASK icon, the text
// and desktop 75x23 buttons; the default border follows the focused button.
// The box opens in the middle of area, the game area (browserDialogInGameArea), and its caption moves it inside it
// (browserCaptionMove).
// Windows sends WM_CANCELMODE to the active window when a message box is displayed, which ends its mouse
// capture (https://learn.microsoft.com/en-us/windows/win32/winmsg/wm-cancelmode). cancelMode does that
// before the box is shown: a press that opened the box no longer routes the clicks on its buttons to the game.
// Windows, not the game, supplies the button captions, so they come from the page catalog (messageBox.*); the title
// and the text are the caller's and stay as given. Without the page's i18n the captions are the English catalog's.
export function createBrowserNativeErrorDialog({world,container=globalThis.document?.body,area=container,cancelMode=null,i18n=createBrowserI18n()}){
 const doc=container?.ownerDocument;if(!doc)throw Error('Native error dialog requires DOM owner.');
 let active=null;
 const decode=b=>typeof b==='string'?b:new TextDecoder('windows-1252').decode(b.subarray(0,b.indexOf(0)));
 function messageBox(intent){
  if(active)throw Error('Native error dialog already active.');
  const type=intent.flags&15;if(intent.kind!=='message-box'||![0,1,4,5].includes(type))throw Error('Native error dialog requires OK, OK/Cancel, Yes/No or Retry/Cancel flags.');const retryCancel=type===5,yesNo=type===4,okCancel=type===1,accept=yesNo?6:retryCancel?4:1,dismiss=yesNo?7:retryCancel||okCancel?2:1;
  const previous=doc.activeElement,dialog=doc.createElement('dialog'),title=doc.createElement('h2'),close=doc.createElement('button'),content=doc.createElement('div'),body=doc.createElement('p'),buttons=doc.createElement('div'),retry=doc.createElement('button'),cancel=doc.createElement('button'),icon=classicMessageIcon(intent.flags);
  const hasChecks=Array.isArray(intent.checks)&&intent.checks.length>0,checksBox=hasChecks?doc.createElement('div'):null;
  const checkInputs=hasChecks?intent.checks.map(row=>{const label=doc.createElement('label'),input=doc.createElement('input'),span=doc.createElement('span');label.className='nd-msg-check';input.type='checkbox';input.checked=row.checked===true;input.dataset.checkId=row.id;span.textContent=row.labelKey?i18n.t(row.labelKey):decode(row.label);label.append(input,span);checksBox.appendChild(label);return[row.id,input];}):null;
  const titleId='native-error-title',bodyId='native-error-detail';title.id=titleId;body.id=bodyId;title.textContent=decode(intent.title);body.textContent=decode(intent.message);dialog.setAttribute('aria-labelledby',titleId);dialog.setAttribute('aria-describedby',bodyId);dialog.setAttribute('role','alertdialog');
  dialog.className='nd-window nd-frame3';dialog.dataset.nativeErrorDialog='true';title.className='nd-caption nd-has-close';title.style.position='relative';close.type='button';close.className='nd-close';close.tabIndex=-1;close.disabled=yesNo;close.setAttribute('aria-hidden','true');title.appendChild(close);content.className='nd-msg-body';body.className='nd-msg-text';if(icon){const picture=doc.createElement('div');picture.className=icon;content.appendChild(picture);}else if(checksBox){checksBox.dataset.noIcon='true';checksBox.setAttribute('data-no-icon','true');}content.appendChild(body);if(checksBox)checksBox.className='nd-msg-checks';buttons.className='nd-msg-buttons';
  const defaultSecond=(retryCancel||yesNo||okCancel)&&(intent.flags&0x300)===0x100;
  retry.type=cancel.type='button';retry.className=defaultSecond?'nd-push':'nd-push nd-default';cancel.className=defaultSecond?'nd-push nd-default':'nd-push';retry.textContent=i18n.t(yesNo?'messageBox.yes':retryCancel?'messageBox.retry':'messageBox.ok');cancel.textContent=i18n.t(yesNo?'messageBox.no':'messageBox.cancel');buttons.append(retry);if(retryCancel||yesNo||okCancel)buttons.append(cancel);buttons.addEventListener('focusin',event=>{for(const b of [retry,cancel])b.classList.toggle('nd-default',b===event.target);});if(checksBox)checksBox.addEventListener('focusin',()=>{retry.classList.toggle('nd-default',true);cancel.classList.toggle('nd-default',false);});installErrorDialogStyle(doc);if(checksBox)dialog.append(title,content,checksBox,buttons);else dialog.append(title,content,buttons);browserCaptionMove(title,dialog,{area:()=>area,buttons:[close]});container.appendChild(dialog);
  return new Promise((resolve,reject)=>{active=dialog;const finish=result=>{if(active!==dialog)return;active=null;const answer=checkInputs&&result===accept?{result,checks:Object.fromEntries(checkInputs.map(([id,input])=>[id,Boolean(input.checked)]))}:result;dialog.close();dialog.remove();if(previous?.isConnected)previous.focus();resolve(answer);};retry.addEventListener('click',()=>finish(accept));cancel.addEventListener('click',()=>finish(dismiss));close.addEventListener('click',()=>{if(!yesNo)finish(dismiss);});dialog.addEventListener('cancel',event=>{event.preventDefault();if(!yesNo||(intent.owner==='editor-delete'&&intent.cancelResult===7))finish(dismiss);});dialog.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();finish(event.target===cancel?dismiss:accept);}});try{cancelMode?.();dialog.showModal();browserDialogInGameArea(dialog,()=>area);(defaultSecond?cancel:retry).focus();}catch(error){active=null;dialog.remove();reject(error);}});
 }
 async function resolveRetry(intent){
  if(intent?.kind!=='retry-dialog'||intent.functionAddress!==0x401380||!Array.isArray(intent.args)||intent.args.length!==6)throw Error('Native save retry intent required.');
  const iterator=createNativeErrorMessage(world).show(...intent.args);let step=iterator.next();
  while(!step.done)step=iterator.next(await messageBox(step.value));return step.value;
 }
 return{resolveRetry,messageBox,diagnostics:()=>({active:active!==null})};
}
