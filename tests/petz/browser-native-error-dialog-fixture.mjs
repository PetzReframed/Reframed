import {loadNativeStateNameResources} from '../../web/petz/native-state-name-resources.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {initializeNativeErrorMessageGlobals,createNativeErrorMessage} from '../../web/petz/native-error-message.js';
import {createBrowserNativeErrorDialog} from '../../web/petz/browser-native-error-dialog.js';

export async function createNativeErrorDialogBrowserCase(payload){
 const resources=await loadNativeStateNameResources({fetchImpl:async()=>({ok:true,json:async()=>payload})});
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const shell={field518:resources.module,flag2b:0,field550:3},application={field34:9};
 const world={...heap.hostServices,...resources.hostServices,getShlGlobals:()=>shell,
  getNativeShellGlobalStorage:()=>({global668a84:null}),getNativeApplicationGlobals:()=>application,
  getNativeRuntimeMemory:()=>heap,getNativeErrorMessageStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 initializeNativeErrorMessageGlobals(world,heap);
 const previous=document.createElement('button');previous.id='previous-focus';previous.textContent='Outside modal';document.body.appendChild(previous);
 const dialog=createBrowserNativeErrorDialog({world,container:document.body});let result=null,error=null,pending=null;
 function start(name){
  if(dialog.diagnostics().active)throw Error('Previous response still pending');
  result=null;error=null;world.global6696c4=97;world.global6587ec=1;world.global6587ed=1;previous.focus();
  const bytes=Uint8Array.from(name+'\0',c=>c.charCodeAt(0));
  pending=dialog.resolveRetry({kind:'retry-dialog',functionAddress:0x401380,args:[0x33,bytes,0x15a0,0x1589,0x15,1]});
  pending.then(value=>{result=value;},failure=>{error=failure.stack??String(failure);});
 }
 // name: the pet whose save failed (the check gives a test pet's name).
 function startShutdown(name){
  result=null;error=null;world.global6696c0=0x33;world.global6444a8.set(Uint8Array.from(name+'\0',c=>c.charCodeAt(0)));previous.focus();
  pending=(async()=>{const g=createNativeErrorMessage(world).shutdown();let step=g.next();while(!step.done)step=g.next(await dialog.messageBox(step.value));return step.value;})();pending.then(value=>{result=value;},failure=>{error=failure.stack??String(failure);});
 }
 function startMessage(flags){
  if(dialog.diagnostics().active)throw Error('Previous response still pending');
  result=null;error=null;previous.focus();const bytes=text=>Uint8Array.from(text+'\0',c=>c.charCodeAt(0));
  pending=dialog.messageBox({kind:'message-box',flags,title:bytes('Confirmation test'),message:bytes('Confirm this action?')});
  pending.then(value=>{result=value;},failure=>{error=failure.stack??String(failure);});
 }
 function status(){const node=document.querySelector('dialog');return{result,error,...dialog.diagnostics(),dialogs:document.querySelectorAll('dialog').length,
  modal:node?.matches(':modal')??false,title:node?.querySelector('h2')?.textContent??null,body:node?.querySelector('p')?.textContent??null,
  focus:document.activeElement?.textContent,restoredFocus:document.activeElement===previous,focusInside:node?.contains(document.activeElement)??false,
  shellCount:shell.field550,applicationCount:application.field34,errorCode:world.global6696c0,previousError:world.global6696c4,
  flags:[world.global6587ec,world.global6587ed],stack:heap.stackDiagnostics(),heap:heap.diagnostics(),resources:resources.diagnostics(),
  injectedNodes:document.querySelectorAll('img,script').length,executed:globalThis.__petNameExecuted??null};}
 function attemptOutsideFocus(){previous.focus();return status();}
 function duplicate(){try{dialog.messageBox({kind:'message-box',flags:0x15});return null;}catch(e){return e.message;}}
 return{start,startShutdown,startMessage,status,attemptOutsideFocus,duplicate};
}
