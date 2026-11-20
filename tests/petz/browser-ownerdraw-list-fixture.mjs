import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createBrowserIntroDialogPlatform} from '../../web/petz/browser-intro-dialog-platform.js';

// Original dialog 215, recording parent procedure: tests the platform contract,
// independently of the recovered More Scenes procedure and its bitmap helpers.
export async function createOwnerdrawListCase(payload,{plain=false,multiple=false,failMeasure=false,failDraw=false,failFont=false,failFontRestore=false,policy=false}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={},resource={},template=heap.registerStaticStorage(Uint8Array.from(payload));let resourceLeases=0;
 const resourceServices={findResource:(m,id,type)=>m===module&&id===215&&type===5?resource:null,loadResource:(_m,r)=>{if(r!==resource)throw Error('unexpected resource');resourceLeases++;return r;},lockResource:()=>template,freeResource:()=>{resourceLeases--;return true;}};
 const container=document.createElement('div');document.body.appendChild(container);
 const messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),surface=createBrowserSurfacePlatform(heap),windows=createBrowserWindowPlatform(heap),world={};
 const measured=[],drawn=[],commands=[],policies=[],heights=Array.from({length:12},(_,i)=>23+i%3*7),names=heights.map((_,i)=>`Scene ${i}`);let dialog,list,result=null,error=null;
 const fontTemplates=[];let fontActive=0,fontReleased=0,dcReleases=0;
 function procedure(hwnd,message,wp,lp){
  if(message===0x110){dialog=hwnd;list=world.getDlgItem(hwnd,1256);for(const name of names)world.sendMessageA(list,0x180,0,name);return 1;}
  if(message===0x2c){const b=heap.bytes(lp),d=new DataView(b.buffer,b.byteOffset,24);measured.push(Array.from({length:6},(_,i)=>d.getUint32(i*4,true)));if(failMeasure)throw Error('intentional measure failure');d.setUint32(16,heights[d.getUint32(8,true)],true);return 1;}
  if(message===0x2b){if(fontActive!==1)throw Error('owner draw without control font');const b=heap.bytes(lp),d=new DataView(b.buffer,b.byteOffset,48),id=d.getUint32(8,true),dc=heap.readPointer(lp,24);drawn.push({type:d.getUint32(0,true),control:wp,id,action:d.getUint32(12,true),state:d.getUint32(16,true),owner:heap.readPointer(lp,20)===list,rect:[28,32,36,40].map(at=>d.getInt32(at,true)),itemData:d.getUint32(44,true)});if(failDraw)throw Error('intentional draw failure');const brush=surface.hostServices.createSolidBrush(d.getUint32(16,true)&1?0x0000ff:0x00ff00);try{surface.hostServices.fillRect(dc,b.subarray(28,44),brush);}finally{surface.hostServices.deleteObject(brush);}return 1;}
  if(message===0x111){commands.push({id:wp&65535,notification:wp>>>16,selection:world.sendMessageA(list,0x188,0,0)});if((wp&65535)===2)world.endDialog(hwnd,0);return 1;}
  return 0;
 }
 const modal=createBrowserIntroDialogPlatform(heap,{container,resourceServices,messagePlatform:messages,surface,windowPlatform:windows,viewport:()=>({left:0,top:0,right:900,bottom:700}),resolveProcedure:()=>procedure,
  templateOverride:({template})=>plain?{...template,controls:template.controls.map(c=>c.id===1256?{...c,style:(c.style&~0x20)|(multiple?0x800:0)}:c)}:null,
  listItemAvailability:row=>{if(!policy)return null;policies.push({...row,module:row.module===module});return{key:`goto.scene_${row.index}`,hidden:row.index===1,disabled:row.index===2};},
  selectListFont:(dc,font)=>{surface.validateTextContext(dc);if(failFont)throw Error('intentional font acquisition failure');fontTemplates.push({...font});fontActive++;return()=>{fontActive--;fontReleased++;if(failFontRestore)throw Error('intentional font restore failure');};},
  fallback:{releaseDC:(hwnd,dc)=>{if(fontActive)throw Error('DC released before control font');dcReleases++;return surface.hostServices.releaseDC(hwnd,dc);},sendMessageA:(_h,m)=>{throw Error(`unimplemented control message ${m.toString(16)}`);}}});
 Object.assign(world,modal.hostServices);
 const pending=world.dialogBoxParamA(module,215,null,{},policy?0x2cea:0).then(r=>{result=r;},e=>{error=e.message;});
 const send=(m,wp=0,lp=0)=>world.sendMessageA(list,m,wp,lp);
 function status(){const node=modal.element(list),canvas=node?.querySelector('canvas');return{measured,drawn,commands,result,error,selection:node?send(0x188):-1,scroll:node?.scrollTop??0,client:[node?.clientWidth??0,node?.clientHeight??0],canvas:canvas?{width:canvas.width,height:canvas.height,top:canvas.style.top,pixel:[...canvas.getContext('2d').getImageData(3,3,1,1).data]}:null,dialog:modal.diagnostics(),stack:heap.stackDiagnostics(),display:surface.displayDiagnostics(),surface:surface.diagnostics()};}
 async function finish(){if(modal.diagnostics().dialogs)world.endDialog(dialog,7);await pending;const state={...status(),resourceLeases,font:{templates:fontTemplates,active:fontActive,released:fontReleased,dcReleases}};messages.dispose();container.remove();return state;}
 const text=i=>{const raw=heap.registerStackStorage(new Uint8Array(256));try{const n=send(0x189,i,raw);return n<0?null:String.fromCharCode(...heap.bytes(raw,0,n));}finally{heap.releaseStackStorage(raw);}};
 return{status,diagnostics:()=>({error,result,dialog:modal.diagnostics()}),send,finish,text,policies,clearDrawn:()=>{drawn.length=0;},height:i=>send(0x1a1,i),reset:()=>send(0x184),select:i=>send(0x186,i),names};
}
