import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserIntroDialogPlatform} from '../../web/petz/browser-intro-dialog-platform.js';
import {createBrowserMobileLayout} from '../../web/shared/browser-mobile-layout.js';
import {browserAdoptionNameLayout,createBrowserAdoptionNameExtension} from '../../web/petz/browser-adoption-name.js';
// The name the stand-in suggestion gives (the dice of the naming dialog): a role's (tests/petz/test-pets.js).
import {ADOPTION_NAMES} from './test-pets.js';
// Original template and real adapter; the observer records native command IDs,
// not adoption validation or saving, which belong to the full-game checker.
export function createAdoptionKeyboardCase(raw,{id=163}={}){
 const page=document.createElement('main'),viewportNode=document.createElement('div'),container=document.createElement('div');
 Object.assign(page.style,{padding:'16px',maxWidth:'1056px',boxSizing:'border-box',margin:'0 auto'});Object.assign(viewportNode.style,{position:'relative',width:'100%'});Object.assign(container.style,{position:'relative',width:'1024px',height:'768px'});viewportNode.append(container);page.append(viewportNode);document.body.replaceChildren(page);document.body.style.margin='0';
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),surface=createBrowserSurfacePlatform(heap),windows=createBrowserWindowPlatform(heap),module={},resource=Uint8Array.from(raw),commands=[];
 const resources={findResource:()=>resource,loadResource:()=>resource,lockResource:()=>resource,freeResource:()=>true};let api,result=null,submitted=null;
 const procedure=(hwnd,message,wp)=>{if(message===0x110)return 1;if(message===0x111){commands.push(wp);if((wp&65535)===1||(wp&65535)===2){const out=new Uint8Array(256);api.hostServices.getDlgItemTextA(hwnd,1102,out,256);submitted=String.fromCharCode(...out.subarray(0,out.indexOf(0)));api.hostServices.endDialog(hwnd,wp&65535);}return 1;}return 0;};
 api=createBrowserIntroDialogPlatform(heap,{container,resourceServices:resources,messagePlatform:messages,surface,windowPlatform:windows,viewport:()=>({left:0,top:0,right:1024,bottom:768}),resolveProcedure:()=>procedure,fallback:{...surface.hostServices,...windows.hostServices},templateOverride:({template})=>id===163?browserAdoptionNameLayout(template):template,extension:()=>id===163?createBrowserAdoptionNameExtension(document,{breed:'Tabby',suggest:async()=>ADOPTION_NAMES.secondAdopted}):null});
 const layout=createBrowserMobileLayout({page,viewport:viewportNode,workspace:container});
 api.hostServices.dialogBoxParamA(module,id,null,{},0).then(value=>{result=value;});
 return{layout,commands,status:()=>({result,submitted,dialogs:api.diagnostics(),stack:heap.stackDiagnostics(),heap:heap.diagnostics(),surface:surface.diagnostics(),display:surface.displayDiagnostics()}),dispose(){layout.dispose();messages.dispose();page.remove();}};
}
