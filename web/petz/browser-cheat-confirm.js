import {smallGameControlsMedia} from '../shared/browser-game-area.js';
import {installClassicDialogStyle,classicMessageIcon,browserCaptionMove,browserDialogInGameArea} from '../shared/browser-classic-dialog-style.js';
// Cheat Options' confirmation of a cheat that cannot be undone (Neglect, Delete
// pet): a classic Yes/No message box drawn as the game's own message boxes
// (browser-native-error-dialog.js): caption with its close button, the
// exclamation icon (MB_ICONEXCLAMATION), the text and 75x23 push buttons, the
// default border on the focused button. No has the focus first
// (MB_DEFBUTTON2), so Enter or Space, or a second press where the panel's
// button was, cannot confirm; Escape and the close button also answer No. It
// is modal (showModal): nothing under it can be pressed while it is open. On a
// phone (below 1056 pixels) it has readable text and 44-pixel buttons, as the
// game's message boxes have there. Resolves true only for Yes.
const phones=new WeakSet();
function installPhoneStyle(doc){
 if(phones.has(doc))return;const sheet=new doc.defaultView.CSSStyleSheet();
 sheet.replaceSync(`${smallGameControlsMedia(doc.defaultView)}{
 dialog[data-cheat-confirm]{box-sizing:border-box;width:480px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);overflow:auto;font-size:16px;line-height:22px}
 dialog[data-cheat-confirm] .nd-caption{height:auto;min-height:48px;padding:12px 52px 12px 8px;font-size:16px;line-height:22px;white-space:normal;overflow-wrap:anywhere}
 dialog[data-cheat-confirm] .nd-close,dialog[data-cheat-confirm] .nd-close:hover:not(:disabled){width:44px;height:44px;background-position:18px 18px}
 dialog[data-cheat-confirm] .nd-msg-body{max-width:none;padding:12px;gap:12px}
 dialog[data-cheat-confirm] .nd-msg-text{min-width:0;font:inherit;line-height:22px;overflow-wrap:anywhere}
 dialog[data-cheat-confirm] .nd-msg-buttons{flex-wrap:wrap;padding:12px;gap:8px}
 dialog[data-cheat-confirm] .nd-msg-buttons .nd-push,dialog[data-cheat-confirm] .nd-msg-buttons .nd-push:hover:not(:disabled){flex:1 1 96px;font:inherit;line-height:22px;min-height:44px;width:auto;height:auto;min-width:96px;max-width:100%;padding:10px 12px;white-space:normal}
 }`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];phones.add(doc);
}
export function browserCheatConfirm(parent,{title,message,yes,no,closeLabel}){
 const doc=parent.ownerDocument,element=tag=>doc.createElement(tag),dialog=element('dialog'),caption=element('h2'),close=element('button'),content=element('div'),icon=element('div'),text=element('p'),buttons=element('div'),accept=element('button'),cancel=element('button');
 installClassicDialogStyle(doc);installPhoneStyle(doc);
 dialog.className='nd-window nd-frame3';dialog.dataset.cheatConfirm='true';dialog.setAttribute('role','alertdialog');caption.id='cheat-confirm-title';text.id='cheat-confirm-text';dialog.setAttribute('aria-labelledby',caption.id);dialog.setAttribute('aria-describedby',text.id);
 caption.className='nd-caption nd-has-close';caption.style.position='relative';caption.textContent=title;close.type='button';close.className='nd-close';close.tabIndex=-1;close.setAttribute('aria-label',closeLabel);caption.appendChild(close);
 content.className='nd-msg-body';icon.className=classicMessageIcon(0x30);text.className='nd-msg-text';text.textContent=message;content.appendChild(icon);content.appendChild(text);
 buttons.className='nd-msg-buttons';for(const [b,label]of [[accept,yes],[cancel,no]]){b.type='button';b.className='nd-push';b.textContent=label;buttons.appendChild(b);}cancel.className='nd-push nd-default';
 buttons.addEventListener('focusin',event=>{for(const b of [accept,cancel])b.className=b===event.target?'nd-push nd-default':'nd-push';});
 dialog.appendChild(caption);dialog.appendChild(content);dialog.appendChild(buttons);browserCaptionMove(caption,dialog,{area:()=>parent,buttons:[close]});parent.appendChild(dialog);
 return new Promise(resolve=>{
  let done=false;const finish=value=>{if(done)return;done=true;dialog.close();dialog.remove();resolve(value);};
  accept.addEventListener('click',()=>finish(true));cancel.addEventListener('click',()=>finish(false));close.addEventListener('click',()=>finish(false));
  dialog.addEventListener('cancel',event=>{event.preventDefault();finish(false);});
  // Keys stay in the box: the panel's own Escape would close the panel under it.
  dialog.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Enter'){event.preventDefault();finish(event.target===accept);}});
  dialog.showModal();browserDialogInGameArea(dialog,()=>parent);cancel.focus();
 });
}
