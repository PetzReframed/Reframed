import {createNativeRuntimeMemory} from '/web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '/web/petz/browser-surface-platform.js';
import {createBrowserWindowPlatform} from '/web/petz/browser-window-platform.js';
import {createBrowserMessagePlatform} from '/web/petz/browser-message-platform.js';
import {createBrowserIntroDialogPlatform} from '/web/petz/browser-intro-dialog-platform.js';
import {createBrowserMobileLayout} from '/web/shared/browser-mobile-layout.js';
import {TEST_PETS} from './test-pets.js';
// The profile shows the test male cat.
const CAT=TEST_PETS.maleCat;
export function profileCase(raw,{asynchronous=false}={}){
 const page=document.createElement('main'),viewport=document.createElement('div'),workspace=document.createElement('div');
 Object.assign(page.style,{padding:'16px',maxWidth:'1056px',boxSizing:'border-box',margin:'0 auto'});Object.assign(viewport.style,{position:'relative',width:'100%'});Object.assign(workspace.style,{position:'relative',width:'1024px',height:'768px'});viewport.append(workspace);page.append(viewport);document.body.replaceChildren(page);document.body.style.margin='0';
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),surface=createBrowserSurfacePlatform(heap),windows=createBrowserWindowPlatform(heap),module={},resource=Uint8Array.from(raw),commands=[];
 const resources={findResource:()=>resource,loadResource:()=>resource,lockResource:()=>resource,freeResource:()=>true};let api,result=null,handle=null,resultError=null,pending=null,holds=0,releases=0;
 const platform={...messages,holdModal(){holds++;const release=messages.holdModal();return()=>{holds--;releases++;release();};}};
 const procedure=(h,m,wp)=>{if(m===0x110){const text=(id,s)=>api.hostServices.setDlgItemTextA(h,id,Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));text(1183,`${CAT.name} the ${CAT.breed}`);text(1185,'Owner:\tExample\r\nBreed:\tB+W Shorthair\r\nGender:\tMale\r\nAge:\tAdult\r\n\r\nMini Games Results:\r\nObstacle Course:\t0 / 0');text(1184,'A retained comment');return 1;}if(m===0x111){if((wp>>>16)===0)commands.push(wp&65535);if([1,2].includes(wp&65535))api.hostServices.endDialog(h,wp&65535);return 1;}return 0;};
 const sync=(h,...args)=>{handle=h;return procedure(h,...args);};
 api=createBrowserIntroDialogPlatform(heap,{container:workspace,resourceServices:resources,messagePlatform:platform,surface,windowPlatform:windows,viewport:()=>({left:0,top:0,right:1024,bottom:768}),resolveProcedure:()=>asynchronous?{procedure:sync,procedureAsync:async(h,...args)=>{await new Promise((resolve,reject)=>{pending={resolve,reject};});pending=null;return procedure(h,...args);}}:sync,fallback:{...surface.hostServices,...windows.hostServices}});
 api.hostServices.dialogBoxParamA(module,183,null,{},0).then(v=>{result=v;},e=>{resultError=e.message;});
 const dialog=workspace.querySelector('[data-native-dialog-id="183"]'),picture=dialog.querySelector('[data-native-control-id="1182"]'),client=picture.parentElement,canvas=client.querySelector(':scope > canvas'),originalNodes=[...client.querySelectorAll('[data-native-control-id]')];
 const geometry={x:parseFloat(picture.style.left),y:parseFloat(picture.style.top),width:parseFloat(picture.style.width),height:parseFloat(picture.style.height)},ctx=canvas.getContext('2d');ctx.fillStyle='#24419c';ctx.fillRect(geometry.x,geometry.y,geometry.width,geometry.height);ctx.fillStyle='#f0b435';ctx.fillRect(geometry.x+10,geometry.y+10,geometry.width-20,geometry.height-20);
 const pixels=[...ctx.getImageData(0,0,canvas.width,canvas.height).data],layout=createBrowserMobileLayout({page,viewport,workspace});
 return{commands,dialog,client,canvas,geometry,originalNodes,layout,pixels,sendFinal:id=>api.sendFinalMessageA(handle,0x111,id,0),complete:error=>error?pending.reject(Error(error)):pending.resolve(),status:()=>({result,resultError,pending:pending!==null,holds,releases,dialogs:api.diagnostics(),stack:heap.stackDiagnostics(),heap:heap.diagnostics(),display:surface.displayDiagnostics()}),dispose(){layout.dispose();messages.dispose();page.remove();}};
}
