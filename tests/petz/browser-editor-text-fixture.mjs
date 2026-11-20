import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationUiResources} from '../../web/petz/native-application-ui-resources.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createBrowserIntroDialogPlatform} from '../../web/petz/browser-intro-dialog-platform.js';
import {createNativeEditorAreaExit} from '../../web/petz/native-editor-area-exit.js';

// Platform integration only: original edit-control template with a test dialog
// procedure; the CString reader is the actual recovered 491360 implementation.
export async function createEditorTextBrowserCase(payload){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={},resources=await createNativeApplicationUiResources({module,payload,memory:heap});
 const container=document.createElement('div');document.body.appendChild(container);
 const messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),surface=createBrowserSurfacePlatform(heap),windows=createBrowserWindowPlatform(heap),world={...heap.hostServices};
 let dialog,previous,subclassCalls=0,result;const entry={},subclass={};
 const modal=createBrowserIntroDialogPlatform(heap,{container,resourceServices:resources.resourceSource.hostServices,messagePlatform:messages,surface,windowPlatform:windows,viewport:()=>({left:0,top:0,right:800,bottom:600}),
  resolveProcedure:p=>p===entry?(h,m)=>{if(m===0x110)dialog=h;return 0;}:(h,m,w,l)=>{if(p!==subclass)throw Error('Unexpected procedure');if(m===14)subclassCalls++;return world.callWindowProcA(previous,h,m,w,l);},fallback:{getWindowTextLengthA:()=>0}});
 Object.assign(world,modal.hostServices);
 const pending=world.dialogBoxParamA(module,188,null,entry,0).then(r=>{result=r;});
 const raw=heap.hostServices.allocateNativePetConstruction(4),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);const out=views.record(0,4);out.field0=heap.hostServices.allocateNativePetConstruction(4);heap.bytes(out.field0).set([111,108,100,0]);
 const control=world.getDlgItem(dialog,1197),reader=createNativeEditorAreaExit(world);
 function read(){const length=world.getWindowTextLengthA(control),before=heap.diagnostics().heapAllocations;reader.readDialogString(out,dialog,1197);const b=heap.bytes(out.field0);if(heap.diagnostics().heapAllocations!==before)throw Error('CString owner leak');return{length,bytes:[...b],subclassCalls,stack:heap.stackDiagnostics()};}
 function installSubclass(){previous=world.setWindowLongA(control,-4,subclass);}
 function missing(){const old=out.field0;reader.readDialogString(out,dialog,0x7fff);if(out.field0!==old)throw Error('Missing edit changed CString');return world.getWindowTextLengthA(null);}
 function staticReset(){const handle=world.getDlgItem(dialog,1201);world.setWindowTextA(handle,'Static control caption');const old=world.getWindowLongA(handle,-4),data=world.getWindowLongA(handle,-21),before=world.getWindowTextLengthA(handle);if(data!==0||world.setWindowLongA(handle,-4,data)!==old)throw Error('Static reset must return the old procedure');const replacement=world.getWindowLongA(handle,-4);if(!replacement||replacement===old||world.getWindowTextLengthA(handle)!==before)throw Error('Static reset lost default text behavior');if(world.setWindowLongA(handle,-4,old)!==replacement)throw Error('Static procedure restoration returned wrong owner');return{userData:data,length:before,resetPreservedText:true};}
 async function finish(){world.setWindowLongA(control,-4,previous);world.endDialog(dialog,1);await pending;heap.hostServices.freeNativePetConstruction(out.field0);heap.hostServices.freeNativePetConstruction(raw);messages.dispose();container.remove();return{result,dialog:modal.diagnostics(),heap:heap.diagnostics(),stack:heap.stackDiagnostics(),display:surface.displayDiagnostics()};}
 return{read,installSubclass,missing,staticReset,finish};
}
