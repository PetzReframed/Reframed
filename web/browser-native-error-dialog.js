import {createNativeErrorMessage} from './native-error-message.js';
// Win32 MB_RETRYCANCEL, MB_OK and MB_YESNO use an owned DOM modal. The native save
// continuation resumes only after an explicit user choice, including Escape.
export function createBrowserNativeErrorDialog({world,container=globalThis.document?.body}){
 const doc=container?.ownerDocument;if(!doc)throw Error('Native error dialog requires DOM owner.');
 let active=null;
 const decode=b=>new TextDecoder('windows-1252').decode(b.subarray(0,b.indexOf(0)));
 function messageBox(intent){
  if(active)throw Error('Native error dialog already active.');
  const type=intent.flags&15;if(intent.kind!=='message-box'||![0,4,5].includes(type))throw Error('Native error dialog requires OK, Yes/No or Retry/Cancel flags.');const retryCancel=type===5,yesNo=type===4,accept=yesNo?6:retryCancel?4:1,dismiss=yesNo?7:retryCancel?2:1;
  const previous=doc.activeElement,dialog=doc.createElement('dialog'),title=doc.createElement('h2'),body=doc.createElement('p'),buttons=doc.createElement('div'),retry=doc.createElement('button'),cancel=doc.createElement('button');
  const titleId='native-error-title',bodyId='native-error-detail';title.id=titleId;body.id=bodyId;title.textContent=decode(intent.title);body.textContent=decode(intent.message);dialog.setAttribute('aria-labelledby',titleId);dialog.setAttribute('aria-describedby',bodyId);dialog.setAttribute('role','alertdialog');
  retry.type=cancel.type='button';retry.textContent=yesNo?'Yes':retryCancel?'Retry':'OK';cancel.textContent=yesNo?'No':'Cancel';Object.assign(dialog.style,{maxWidth:'32rem',padding:'24px',border:'1px solid #737373',borderRadius:'6px',color:'#171717',background:'#fff',font:'16px system-ui'});body.style.whiteSpace='pre-wrap';Object.assign(buttons.style,{display:'flex',justifyContent:'flex-end',gap:'12px'});buttons.append(retry);if(retryCancel||yesNo)buttons.append(cancel);dialog.append(title,body,buttons);container.appendChild(dialog);
  return new Promise((resolve,reject)=>{active=dialog;const finish=result=>{if(active!==dialog)return;active=null;dialog.close();dialog.remove();if(previous?.isConnected)previous.focus();resolve(result);};retry.addEventListener('click',()=>finish(accept));cancel.addEventListener('click',()=>finish(dismiss));dialog.addEventListener('cancel',event=>{event.preventDefault();if(!yesNo)finish(dismiss);});dialog.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target!==cancel){event.preventDefault();finish(accept);}});try{dialog.showModal();retry.focus();}catch(error){active=null;dialog.remove();reject(error);}});
 }
 async function resolveRetry(intent){
  if(intent?.kind!=='retry-dialog'||intent.functionAddress!==0x401380||!Array.isArray(intent.args)||intent.args.length!==6)throw Error('Native save retry intent required.');
  const iterator=createNativeErrorMessage(world).show(...intent.args);let step=iterator.next();
  while(!step.done)step=iterator.next(await messageBox(step.value));return step.value;
 }
 return{resolveRetry,messageBox,diagnostics:()=>({active:active!==null})};
}
